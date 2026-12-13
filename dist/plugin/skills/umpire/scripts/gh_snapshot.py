#!/usr/bin/env python3
"""Bounded, read-only GitHub discovery snapshots; never ownership or acceptance evidence.

Claims use one GraphQL request per page instead of fetching each historical ref.
Project items and live fields are fully paginated. Nested connections beyond 100
nodes fail closed; item field values cover single-select/iteration values only.
No cache, credential discovery, Git writes or GitHub mutations are performed.
"""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import sys
import threading
import time


PAGE_LIMIT = 100
BYTE_LIMIT = 8 * 1024 * 1024
PROCESS_BYTE_LIMIT = 1024 * 1024
PROCESS_SECONDS = 30
SNAPSHOT_SECONDS = 120
CLAIM_PREFIX = 'refs/heads/umpire/claims/'
NOTES_CLAIM_PREFIX = 'refs/notes/umpire/claims/'
NOTICE = 'Non-atomic discovery only; recheck live gates and use claim.py CAS before any authorized mutation.'

CLAIMS_QUERY = '''query($owner:String!,$name:String!,$prefix:String!,$endCursor:String){
 repository(owner:$owner,name:$name){nameWithOwner
  refs(refPrefix:$prefix,first:100,after:$endCursor){totalCount
   nodes{name target{__typename ... on Commit{oid tree{entries{name object{
    __typename ... on Blob{text isBinary isTruncated}
   }}}}}} pageInfo{hasNextPage endCursor}
  }
 }
}'''

PROJECT_IDENTITY = '''id number title url closed
 owner{__typename ... on User{login} ... on Organization{login}}'''
PROJECT_FIELDS = '''fields(first:100,after:$endCursor){totalCount nodes{__typename
  ... on ProjectV2Field{id name dataType}
  ... on ProjectV2SingleSelectField{id name dataType options{id name}}
  ... on ProjectV2IterationField{id name dataType configuration{
   iterations{id title startDate duration} completedIterations{id title startDate duration}
  }}
 } pageInfo{hasNextPage endCursor}}'''
FIELDS_QUERY = '''query($projectId:ID!,$endCursor:String){node(id:$projectId){__typename
 ... on ProjectV2{''' + PROJECT_IDENTITY + '\n' + PROJECT_FIELDS + '}}}'
ISSUE_MEMBERSHIPS = '''projectItems(first:100,after:$membershipCursor,includeArchived:true){totalCount
 nodes{id project{id}} pageInfo{hasNextPage endCursor}}'''
BINDING_QUERY = '''query($projectId:ID!,$itemId:ID!,$endCursor:String,$membershipCursor:String){
 project:node(id:$projectId){__typename ... on ProjectV2{''' + PROJECT_IDENTITY + '\n' + PROJECT_FIELDS + '''}}
 item:node(id:$itemId){__typename ... on ProjectV2Item{id isArchived project{id} content{__typename
  ... on Issue{id url repository{nameWithOwner} ''' + ISSUE_MEMBERSHIPS + '''}
 } fieldValues(first:100){totalCount nodes{__typename
  ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
 }}}}
}'''
MEMBERSHIPS_QUERY = '''query($issueId:ID!,$endCursor:String){node(id:$issueId){__typename
 ... on Issue{id url ''' + ISSUE_MEMBERSHIPS.replace('$membershipCursor', '$endCursor') + '}}}'
ITEMS_QUERY = '''query($projectId:ID!,$endCursor:String){node(id:$projectId){__typename
 ... on ProjectV2{''' + PROJECT_IDENTITY + '''
 items(first:100,after:$endCursor){totalCount nodes{id isArchived content{__typename
  ... on Issue{id number title url state stateReason viewerDidAuthor author{login} repository{nameWithOwner}
   labels(first:100){totalCount nodes{name}} assignees(first:100){totalCount nodes{login}}
   milestone{title} parent{number url repository{nameWithOwner}}
  }
  ... on PullRequest{id number title url state isDraft headRefName baseRefName headRefOid baseRefOid repository{nameWithOwner}}
  ... on DraftIssue{id title}
 } fieldValues(first:100){totalCount nodes{__typename
  ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
  ... on ProjectV2ItemFieldIterationValue{iterationId title field{... on ProjectV2IterationField{id name}}}
 }} } pageInfo{hasNextPage endCursor}}
 }
}}'''
NAMED_TARGET_QUERY = '''query($url:URI!){
 resource(url:$url){__typename
  ... on Issue{id databaseId number title url body state stateReason viewerDidAuthor author{login}
   repository{nameWithOwner defaultBranchRef{name}}
   assignees(first:20){totalCount nodes{login}}
   labels(first:30){totalCount nodes{name}}
   milestone{number title url state} parent{number url state}
   comments(first:20){totalCount nodes{id body}}
   blockedBy(first:20){totalCount nodes{number url state}}
   closedByPullRequestsReferences(first:20,includeClosedPrs:true){totalCount
    nodes{number url state isDraft baseRefName headRefOid mergeCommit{oid} mergedAt}}
   timelineItems(first:20,itemTypes:[CROSS_REFERENCED_EVENT,CONNECTED_EVENT]){totalCount nodes{__typename
    ... on CrossReferencedEvent{source{__typename ... on PullRequest{number url state headRefName}}}
    ... on ConnectedEvent{subject{__typename ... on PullRequest{number url state headRefName}}}
   }}
   projectItems(first:20,includeArchived:true){totalCount nodes{id isArchived
    project{id url closed repositories(first:30){totalCount nodes{nameWithOwner}}}
    fieldValues(first:100){totalCount nodes{__typename
     ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
    }}
   }}
  }
  ... on PullRequest{id databaseId number title url state isDraft baseRefName baseRefOid
   headRefName headRefOid mergeCommit{oid} mergedAt headRepository{nameWithOwner}
   repository{nameWithOwner defaultBranchRef{name}}
  }
 }
}'''
QUERIES = (CLAIMS_QUERY, FIELDS_QUERY, ITEMS_QUERY, BINDING_QUERY, MEMBERSHIPS_QUERY, NAMED_TARGET_QUERY)


class SnapshotError(Exception):
    """A public-safe error code; never carries raw gh output or local paths."""


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise SnapshotError('invalid_arguments')


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        _require(key not in result, 'ambiguous_json')
        result[key] = value
    return result


def _run_gh(args, timeout, byte_limit):
    """Read both pipes concurrently, with a combined limit enforced while running."""
    try:
        process = subprocess.Popen(
            ['gh', *args], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, shell=False, bufsize=0
        )
    except OSError as error:
        raise SnapshotError('gh_unavailable') from error
    chunks = [[], []]
    lock = threading.Lock()
    size = 0
    failures = []

    def read_pipe(stream, index):
        nonlocal size
        try:
            while True:
                chunk = stream.read(65536)
                if not chunk:
                    return
                with lock:
                    size += len(chunk)
                    if size > byte_limit:
                        failures.append('output_limit')
                        process.kill()
                        return
                    chunks[index].append(chunk)
        except (OSError, ValueError):
            with lock:
                failures.append('pipe_failure')

    readers = [threading.Thread(target=read_pipe, args=(stream, index), daemon=True)
               for index, stream in enumerate((process.stdout, process.stderr))]
    try:
        for reader in readers:
            reader.start()
        try:
            code = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired as error:
            raise SnapshotError('timeout') from error
        except OSError as error:
            raise SnapshotError('gh_failed') from error
        for reader in readers:
            reader.join(timeout=1)
        if any(reader.is_alive() for reader in readers):
            raise SnapshotError('pipe_cleanup_failed')
        if failures:
            raise SnapshotError(failures[0])
        if code:
            raise SnapshotError('gh_failed')
        return b''.join(chunks[0]), size
    finally:
        cleanup_failed = False
        if process.poll() is None:
            try:
                process.kill()
                process.wait(timeout=5)
            except (OSError, subprocess.TimeoutExpired):
                cleanup_failed = True
        for stream in (process.stdout, process.stderr):
            try:
                stream.close()
            except OSError:
                cleanup_failed = True
        for reader in readers:
            if reader.ident is not None:
                reader.join(timeout=1)
        if cleanup_failed:
            raise SnapshotError('process_cleanup_failed')


class Client:
    def __init__(self):
        self.deadline = time.monotonic() + SNAPSHOT_SECONDS
        self.pages = 0
        self.bytes = 0

    def graphql(self, query, variables):
        if query not in QUERIES:
            raise SnapshotError('unsupported_query')
        remaining = self.deadline - time.monotonic()
        if self.pages >= PAGE_LIMIT or self.bytes >= BYTE_LIMIT or remaining <= 0:
            raise SnapshotError('snapshot_limit')
        args = ['api', 'graphql', '--hostname', 'github.com', '--method', 'POST', '-f', 'query=' + query]
        for name, value in variables.items():
            if value is not None:
                args.extend(['-f', name + '=' + value])
        output, size = _run_gh(args, min(PROCESS_SECONDS, remaining), min(PROCESS_BYTE_LIMIT, BYTE_LIMIT - self.bytes))
        self.pages += 1
        self.bytes += size
        try:
            response = json.loads(output.decode('utf8'), object_pairs_hook=_unique_object)
        except (ValueError, UnicodeError, RecursionError) as error:
            raise SnapshotError('invalid_json') from error
        if not isinstance(response, dict):
            raise SnapshotError('malformed_response')
        if response.get('errors'):
            raise SnapshotError('graphql_error')
        if not isinstance(response.get('data'), dict):
            raise SnapshotError('missing_data')
        return response['data']


def _require(condition, code='malformed_response'):
    if not condition:
        raise SnapshotError(code)


def _text(value):
    return isinstance(value, str) and bool(value)


def _count(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def _nested(connection):
    _require(isinstance(connection, dict))
    nodes = connection.get('nodes')
    _require(isinstance(nodes, list) and len(nodes) <= 100 and _count(connection.get('totalCount')))
    _require(connection['totalCount'] == len(nodes), 'nested_pagination_required')
    _require(all(isinstance(node, dict) for node in nodes))
    return nodes


def _has_next(connection):
    _require(isinstance(connection, dict))
    info = connection.get('pageInfo')
    _require(isinstance(info, dict) and isinstance(info.get('hasNextPage'), bool))
    return info['hasNextPage']


def _connection(client, query, variables, root_key, connection_key):
    nodes, cursors = [], set()
    cursor, total, identity = None, None, None
    while True:
        root = client.graphql(query, {**variables, 'endCursor': cursor}).get(root_key)
        _require(isinstance(root, dict), 'missing_root')
        current = {key: value for key, value in root.items() if key != connection_key}
        if identity is None:
            identity = current
        _require(current == identity, 'identity_changed')
        connection = root.get(connection_key)
        _require(isinstance(connection, dict))
        page, info = connection.get('nodes'), connection.get('pageInfo')
        _require(isinstance(page, list) and len(page) <= 100 and all(isinstance(node, dict) for node in page))
        _require(_count(connection.get('totalCount')) and isinstance(info, dict))
        if total is None:
            total = connection['totalCount']
        _require(total == connection['totalCount'], 'count_changed')
        _require(isinstance(info.get('hasNextPage'), bool))
        _require(info.get('endCursor') is None or _text(info['endCursor']), 'invalid_cursor')
        nodes.extend(page)
        _require(len(nodes) <= total, 'count_mismatch')
        if not info['hasNextPage']:
            _require(len(nodes) == total, 'incomplete_pagination')
            return identity, nodes
        cursor = info.get('endCursor')
        _require(page and _text(cursor) and cursor not in cursors, 'invalid_cursor')
        cursors.add(cursor)


def _clock(value):
    _require(isinstance(value, str), 'malformed_claim')
    try:
        clock = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except ValueError as error:
        raise SnapshotError('malformed_claim') from error
    _require(clock.tzinfo is not None, 'malformed_claim')
    return clock


def _claim(node, clock, namespace=CLAIM_PREFIX):
    resource, target = node.get('name'), node.get('target')
    if isinstance(resource, str):
        for prefix in (namespace, 'umpire/claims/'):
            if resource.startswith(prefix):
                resource = resource[len(prefix):]
                break
    _require(_text(resource) and re.fullmatch(r'[a-z0-9][a-z0-9-]{0,127}', resource), 'malformed_claim')
    _require(isinstance(target, dict) and target.get('__typename') == 'Commit', 'malformed_claim')
    token = target.get('oid')
    _require(_text(token) and re.fullmatch(r'[0-9a-f]{40}|[0-9a-f]{64}', token), 'malformed_claim')
    tree = target.get('tree')
    _require(isinstance(tree, dict) and isinstance(tree.get('entries'), list), 'malformed_claim')
    entries = tree['entries']
    _require(all(isinstance(entry, dict) for entry in entries), 'malformed_claim')
    matches = [entry.get('object') for entry in entries if entry.get('name') == 'claim.json']
    _require(len(matches) == 1 and isinstance(matches[0], dict), 'malformed_claim')
    blob = matches[0]
    _require(blob.get('__typename') == 'Blob' and blob.get('isBinary') is False and blob.get('isTruncated') is False,
             'malformed_claim')
    _require(isinstance(blob.get('text'), str), 'malformed_claim')
    try:
        record = json.loads(blob['text'], object_pairs_hook=_unique_object)
    except (ValueError, RecursionError) as error:
        raise SnapshotError('malformed_claim') from error
    _require(isinstance(record, dict), 'malformed_claim')
    _require(set(record) == {'version', 'resource', 'run', 'state', 'updated_at', 'expires_at', 'project', 'scope'},
             'malformed_claim')
    _require(type(record['version']) is int and record['version'] == 1 and record['resource'] == resource,
             'malformed_claim')
    _require(record['state'] in ('active', 'released') and _text(record['run'])
             and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,127}', record['run'])
             and isinstance(record['project'], str),
             'malformed_claim')
    _require(isinstance(record['scope'], list) and all(isinstance(scope, str) for scope in record['scope']),
             'malformed_claim')
    # Scope names are public coordination keys, never local absolute paths.
    _require(not any(scope.startswith(('/', '\\', '~', 'file:')) or re.match(r'^[A-Za-z]:', scope)
                     for scope in record['scope']), 'unsafe_claim_scope')
    expires = _clock(record['expires_at'])
    _require(expires >= _clock(record['updated_at']), 'malformed_claim')
    return {**record, 'token': token, 'ref': namespace + resource, 'expired': expires <= clock}


def _envelope(kind, identity, client, **data):
    return {'schemaVersion': 1, 'kind': kind, 'identity': identity, 'readOnly': True, 'complete': True,
            'observedAt': datetime.now(timezone.utc).isoformat(), 'pages': client.pages, 'bytes': client.bytes,
            'notice': NOTICE, **data}


def claims_snapshot(client, repository, active_only=False):
    _require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}', repository), 'invalid_repository')
    owner, name = repository.split('/')
    _require(name not in ('.', '..'), 'invalid_repository')
    clock = datetime.now(timezone.utc)
    records = []
    for prefix in (CLAIM_PREFIX, NOTES_CLAIM_PREFIX):
        identity, nodes = _connection(client, CLAIMS_QUERY,
                                      {'owner': owner, 'name': name, 'prefix': prefix}, 'repository', 'refs')
        _require(_text(identity.get('nameWithOwner')) and identity['nameWithOwner'].casefold() == repository.casefold(),
                 'repository_mismatch')
        records.extend(_claim(node, clock, prefix) for node in nodes)
    _require(len({record['resource'] for record in records}) == len(records), 'duplicate_claim')
    selected = [record for record in records if not active_only or record['state'] == 'active']
    return _envelope('claims', identity['nameWithOwner'], client, totalClaims=len(records),
                     activeOnly=active_only, claims=selected)


def _project_identity(identity, project_id):
    _require(identity.get('__typename') == 'ProjectV2' and identity.get('id') == project_id, 'project_mismatch')
    _require(_count(identity.get('number')) and identity['number'] > 0 and _text(identity.get('title')))
    _require(_text(identity.get('url')) and isinstance(identity.get('closed'), bool))
    owner = identity.get('owner')
    _require(isinstance(owner, dict) and owner.get('__typename') in ('User', 'Organization') and _text(owner.get('login')))


def operator_candidate(issue, repo):
    """Only verified, open, operator-authored issues in this repository enter auto-pick."""
    author = issue.get('author')
    login = author.get('login') if isinstance(author, dict) else None
    return (issue.get('__typename') == 'Issue' and issue.get('viewerDidAuthor') is True and
            issue.get('state') == 'OPEN' and issue['repository']['nameWithOwner'] == repo and
            _text(login) and all(_text(user.get('login')) and user['login'].casefold() == login.casefold()
                                  for user in _nested(issue.get('assignees'))))


def project_snapshot(client, project_id, candidates_for=None):
    _require(isinstance(project_id, str) and re.fullmatch(r'[A-Za-z0-9_=-]{1,200}', project_id), 'invalid_project_id')
    identity, fields = _connection(client, FIELDS_QUERY, {'projectId': project_id}, 'node', 'fields')
    _project_identity(identity, project_id)
    other, items = _connection(client, ITEMS_QUERY, {'projectId': project_id}, 'node', 'items')
    _require(identity == other, 'identity_changed')
    for field in fields:
        _require(all(_text(field.get(key)) for key in ('id', 'name', 'dataType')))
        kind = field.get('__typename')
        _require(kind in ('ProjectV2Field', 'ProjectV2SingleSelectField', 'ProjectV2IterationField'), 'unsupported_field')
        if kind == 'ProjectV2SingleSelectField':
            options = field.get('options')
            _require(isinstance(options, list) and all(isinstance(option, dict) and _text(option.get('id'))
                                                      and _text(option.get('name')) for option in options))
            _require(len({option['id'] for option in options}) == len(options), 'duplicate_option')
        if kind == 'ProjectV2IterationField':
            config = field.get('configuration')
            _require(isinstance(config, dict))
            for key in ('iterations', 'completedIterations'):
                values = config.get(key)
                _require(isinstance(values, list) and all(isinstance(value, dict) and _text(value.get('id'))
                    and _text(value.get('title')) and _text(value.get('startDate')) and _count(value.get('duration'))
                    for value in values))
    _require(len({field['id'] for field in fields}) == len(fields), 'duplicate_field')
    _require(all(_text(item.get('id')) for item in items))
    _require(len({item['id'] for item in items}) == len(items), 'duplicate_item')
    for item in items:
        _require(isinstance(item.get('isArchived'), bool))
        for value in _nested(item.get('fieldValues')):
            _require(_text(value.get('__typename')))
            if value['__typename'] in ('ProjectV2ItemFieldSingleSelectValue', 'ProjectV2ItemFieldIterationValue'):
                field = value.get('field')
                _require(isinstance(field, dict) and _text(field.get('id')) and _text(field.get('name')))
                key = 'optionId' if value['__typename'] == 'ProjectV2ItemFieldSingleSelectValue' else 'iterationId'
                _require(_text(value.get(key)))
        content = item.get('content')
        if content is None:
            continue
        _require(isinstance(content, dict) and _text(content.get('id')) and _text(content.get('title')))
        kind = content.get('__typename')
        _require(kind in ('Issue', 'PullRequest', 'DraftIssue'), 'unsupported_content')
        if kind == 'DraftIssue':
            continue
        _require(_count(content.get('number')) and content['number'] > 0 and _text(content.get('url')))
        _require(isinstance(content.get('repository'), dict) and _text(content['repository'].get('nameWithOwner')))
        if kind == 'Issue':
            _require(content.get('state') in ('OPEN', 'CLOSED'))
            _require(all(_text(label.get('name')) for label in _nested(content.get('labels'))))
            _require(all(_text(user.get('login')) for user in _nested(content.get('assignees'))))
            milestone, parent = content.get('milestone'), content.get('parent')
            _require(milestone is None or isinstance(milestone, dict) and _text(milestone.get('title')))
            if parent is not None:
                _require(isinstance(parent, dict) and _count(parent.get('number')) and parent['number'] > 0
                         and _text(parent.get('url')) and isinstance(parent.get('repository'), dict)
                         and _text(parent['repository'].get('nameWithOwner')))
        else:
            _require(content.get('state') in ('OPEN', 'CLOSED', 'MERGED') and isinstance(content.get('isDraft'), bool))
    if candidates_for:
        _require(re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+', candidates_for), 'invalid_repository')
        candidates = [item for item in items if not item['isArchived'] and
                      operator_candidate(item.get('content') or {}, candidates_for)]
        return _envelope('intake-candidates', identity, client, repository=candidates_for, items=candidates)
    return _envelope('project', identity, client, fields=fields, items=items,
                     limitations=['Nested connections above 100 require separate pagination; this command fails instead.',
                                  'Item field values include single-select/iteration details; other types are identified only.',
                                  'Read full canonical issue/dependency/PR evidence separately; counts do not establish eligibility.'])


def project_binding(client, args):
    data = client.graphql(BINDING_QUERY, {'projectId': args.project_id, 'itemId': args.item_id})
    project, item = data.get('project'), data.get('item')
    _require(isinstance(project, dict), 'project_mismatch')
    identity = {key: value for key, value in project.items() if key != 'fields'}
    _project_identity(identity, args.project_id)
    _require(identity['url'] == args.project_url, 'project_mismatch')
    _require(isinstance(item, dict) and item.get('__typename') == 'ProjectV2Item'
             and item.get('id') == args.item_id and item.get('project') == {'id': args.project_id}
             and item.get('isArchived') is False, 'item_mismatch')
    issue = item.get('content')
    _require(isinstance(issue, dict) and issue.get('__typename') == 'Issue' and _text(issue.get('id'))
             and issue.get('url') == args.content_url
             and issue.get('repository') == {'nameWithOwner': args.repo}, 'content_mismatch')

    fields = project.get('fields')
    if _has_next(fields):
        observed, fields = _connection(client, FIELDS_QUERY, {'projectId': args.project_id}, 'node', 'fields')
        _require(observed == identity, 'identity_changed')
    else:
        fields = _nested(fields)
    _require(all(_text(field.get('id')) and _text(field.get('name')) for field in fields))
    _require(len({field['id'] for field in fields}) == len(fields), 'duplicate_field')
    matches = [field for field in fields if field.get('name') == args.field_name]
    _require(len(matches) == 1, 'missing_or_ambiguous_field')
    field = matches[0]
    _require(field.get('id') == args.field_id and field.get('__typename') == 'ProjectV2SingleSelectField'
             and field.get('dataType') == 'SINGLE_SELECT', 'field_mismatch')
    options = field.get('options')
    _require(isinstance(options, list) and all(isinstance(option, dict) and _text(option.get('id'))
                                             and _text(option.get('name')) for option in options))
    _require(len({option['id'] for option in options}) == len(options), 'duplicate_option')
    target = [option['id'] for option in options if option['name'] == args.option_name]
    _require(target == [args.option_id], 'option_mismatch')

    memberships = issue.get('projectItems')
    if _has_next(memberships):
        observed, memberships = _connection(client, MEMBERSHIPS_QUERY, {'issueId': issue['id']},
                                            'node', 'projectItems')
        _require(observed == {'__typename': 'Issue', 'id': issue['id'], 'url': args.content_url}, 'identity_changed')
    else:
        memberships = _nested(memberships)
    _require(all(_text(member.get('id')) and isinstance(member.get('project'), dict)
                 and _text(member['project'].get('id')) for member in memberships))
    _require([member.get('id') for member in memberships if member.get('project') == {'id': args.project_id}]
             == [args.item_id], 'missing_or_ambiguous_membership')
    values = [value for value in _nested(item.get('fieldValues'))
              if value.get('__typename') == 'ProjectV2ItemFieldSingleSelectValue']
    _require(all(isinstance(value.get('field'), dict) and _text(value['field'].get('id'))
                 for value in values), 'invalid_value_binding')
    current = [value for value in values if value['field']['id'] == args.field_id]
    if not current:
        return {'optionId': None}
    _require(len(current) == 1 and current[0]['field'].get('name') == args.field_name
             and {'id': current[0].get('optionId'), 'name': current[0].get('name')} in options,
             'invalid_value_binding')
    return {'optionId': current[0]['optionId']}


def named_target(client, args):
    _require(re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+', args.repo)
             and 0 < args.number <= 2147483647, 'invalid_arguments')
    is_issue = args.target_type == 'issue'
    _require(is_issue or not getattr(args, 'auto_pick', False), 'explicit_issue_selection_required')
    if is_issue:
        _require(args.project_url and re.fullmatch(
            r'https://github\.com/(users|orgs)/[A-Za-z0-9-]+/projects/[1-9][0-9]*', args.project_url),
            'invalid_project_url')
    else:
        _require(args.project_url is None, 'invalid_arguments')
    url = f'https://github.com/{args.repo}/{"issues" if is_issue else "pull"}/{args.number}'
    target = client.graphql(NAMED_TARGET_QUERY, {'url': url}).get('resource')
    _require(isinstance(target, dict) and target.get('url') == url
             and target.get('__typename') == ('Issue' if is_issue else 'PullRequest')
             and target.get('number') == args.number and _text(target.get('id'))
             and _count(target.get('databaseId')) and target['databaseId'] > 0,
             'content_mismatch')
    repository = target.get('repository')
    _require(isinstance(repository, dict) and repository.get('nameWithOwner') == args.repo,
             'repository_mismatch')
    default = repository.get('defaultBranchRef')
    _require(isinstance(default, dict) and _text(default.get('name')))
    state = target.get('state')
    if not is_issue:
        _require(state in ('OPEN', 'CLOSED', 'MERGED') and isinstance(target.get('isDraft'), bool)
                 and _text(target.get('baseRefName')) and _text(target.get('headRefName'))
                 and _text(target.get('headRefOid')) and re.fullmatch(r'[0-9a-f]{40}', target['headRefOid']))
        route = 'inspect-pr'
        selected = getattr(args, 'target_branch', None) or default['name']
        if state == 'MERGED' and target['baseRefName'] == selected:
            merge = target.get('mergeCommit')
            _require(isinstance(merge, dict) and _text(merge.get('oid')) and re.fullmatch(r'[0-9a-f]{40}', merge['oid'])
                     and _text(target.get('mergedAt')), 'missing_merge_evidence')
            route = 'prove-merged-main' if selected == 'main' else 'prove-merged-target'
        return _envelope('named-target', repository, client, target=target, route=route)

    _require(state in ('OPEN', 'CLOSED'))
    for connection in ('assignees', 'labels', 'comments', 'blockedBy',
                       'closedByPullRequestsReferences', 'timelineItems'):
        _nested(target.get(connection))
    for event in target['timelineItems']['nodes']:
        link = 'source' if event.get('__typename') == 'CrossReferencedEvent' else 'subject'
        _require(isinstance(event.get(link), dict), 'incomplete_issue_links')
    memberships = _nested(target.get('projectItems'))
    _require(all(isinstance(item.get('project'), dict) and _text(item['project'].get('url'))
                 for item in memberships), 'incomplete_memberships')
    matches = [item for item in memberships if item['project']['url'] == args.project_url]
    _require(len(matches) == 1, 'missing_or_ambiguous_membership')
    item = matches[0]
    project = item['project']
    _require(item.get('isArchived') is False and _text(item.get('id'))
             and project.get('closed') is False and _text(project.get('id')), 'inactive_membership')
    _require(any(node.get('nameWithOwner') == args.repo for node in _nested(project.get('repositories'))),
             'project_not_linked')
    _nested(item.get('fieldValues'))
    if getattr(args, 'auto_pick', False):
        _require(operator_candidate(target, args.repo), 'explicit_issue_selection_required')
    return _envelope('named-target', repository, client, target=target, membership=item,
                     issueClaim=f"issue-{target['databaseId']}", route='inspect-issue')


def main(argv=None):
    parser = Parser(description=__doc__)
    commands = parser.add_subparsers(dest='kind', required=True)
    claims = commands.add_parser('claims')
    claims.add_argument('--repo', required=True)
    claims.add_argument('--active-only', action='store_true')
    project = commands.add_parser('project')
    project.add_argument('--id', required=True)
    project.add_argument('--candidates-for', metavar='OWNER/REPO')
    binding = commands.add_parser('project-binding')
    for field in ('project-id', 'item-id', 'field-id', 'project-url', 'content-url',
                  'repo', 'field-name', 'option-name', 'option-id'):
        binding.add_argument('--' + field, required=True)
    named = commands.add_parser('named-target')
    named.add_argument('--repo', required=True)
    named.add_argument('--number', type=int, required=True)
    named.add_argument('--target-type', choices=('issue', 'pr'), required=True)
    named.add_argument('--project-url')
    named.add_argument('--auto-pick', action='store_true')
    named.add_argument('--target-branch')
    try:
        args = parser.parse_args(argv)
        client = Client()
        if args.kind == 'claims':
            result = claims_snapshot(client, args.repo, args.active_only)
        elif args.kind == 'project':
            result = project_snapshot(client, args.id, args.candidates_for)
        elif args.kind == 'project-binding':
            result = project_binding(client, args)
        else:
            result = named_target(client, args)
        payload = json.dumps(result, sort_keys=True)
        if args.kind != 'claims':
            here = Path(__file__).resolve()
            # Installed skill and root script copies both use their own packaged runtime.
            roots = (here.parents[1], here.parents[3]) if here.parent.parent.name == 'umpire' and here.parents[2].name == 'skills' else (here.parents[1],)
            cli = next((root / 'runtime' / name for root in roots for name in ('cli.js', 'cli.ts')
                        if (root / 'runtime' / name).is_file()), None)
            _require(cli is not None, 'remote_screening_unavailable')
            try:
                checked = subprocess.run(['bun', str(cli), 'track', 'screen'], input=payload,
                                         text=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                                         timeout=15, check=False)
            except (OSError, subprocess.TimeoutExpired):
                raise SnapshotError('remote_screening_unavailable') from None
            if checked.returncode:
                held = re.fullmatch(r'Remote content held for human review at ([\w.$\[\]]{1,180})(?: \(record #(\d{1,16})\))?\.\s*',
                                    checked.stderr, re.ASCII)
                _require(held is not None, 'remote_screening_unavailable')
                location = held[1] + (f' (record #{held[2]})' if held[2] else '')
                raise SnapshotError(f'remote_content_held_for_human_review at {location}')
        print(payload)
        return 0
    except SnapshotError as error:
        print(json.dumps({'schemaVersion': 1, 'readOnly': True, 'complete': False, 'error': str(error)}), file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print(json.dumps({'schemaVersion': 1, 'readOnly': True, 'complete': False, 'error': 'cancelled'}), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
