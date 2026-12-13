#!/usr/bin/env python3
"""Plan explicit single-select project updates offline; never execute or authorize them."""

import argparse
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import sys


SNAPSHOT_LIMIT = 8 * 1024 * 1024
UPDATES_LIMIT = 256 * 1024
UPDATE_LIMIT = 100
CONTENT_URL = re.compile(r'https://github\.com/([A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100})/(issues|pull)/([1-9][0-9]*)\Z')
WARNING = ('Offline plan from a potentially stale, non-atomic snapshot; no command was executed. '
           'Refresh ownership, acceptance and live bindings before authorized writes; read back each result. '
           'An explicit Done option does not establish completion or acceptance.')


class PlanError(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise PlanError('invalid_arguments')


def require(condition, code='invalid_snapshot'):
    if not condition:
        raise PlanError(code)


def text(value):
    return isinstance(value, str) and 0 < len(value) <= 512 and value.strip() == value and not any(ord(c) < 32 for c in value)


def opaque_id(value):
    return text(value) and not value.startswith('-')


def count(value):
    return type(value) is int and value >= 0


def nodes(connection):
    require(isinstance(connection, dict) and isinstance(connection.get('nodes'), list))
    require(count(connection.get('totalCount')) and len(connection['nodes']) <= 100)
    require(connection['totalCount'] == len(connection['nodes']), 'nested_truncation')
    require(all(isinstance(node, dict) for node in connection['nodes']))
    return connection['nodes']


def validate_snapshot(snapshot, project_id):
    require(isinstance(snapshot, dict) and type(snapshot.get('schemaVersion')) is int and snapshot['schemaVersion'] == 1)
    require(set(snapshot) == {'schemaVersion', 'kind', 'identity', 'readOnly', 'complete', 'observedAt',
                              'pages', 'bytes', 'notice', 'fields', 'items', 'limitations'})
    require(snapshot.get('kind') == 'project' and snapshot.get('readOnly') is True and snapshot.get('complete') is True)
    require(text(snapshot.get('observedAt')))
    try:
        observed = datetime.fromisoformat(snapshot['observedAt'].replace('Z', '+00:00'))
    except ValueError as error:
        raise PlanError('invalid_snapshot') from error
    require(observed.tzinfo is not None and count(snapshot.get('pages')) and snapshot['pages'] > 0
            and count(snapshot.get('bytes')) and text(snapshot.get('notice')))
    require(isinstance(snapshot.get('limitations'), list) and all(text(value) for value in snapshot['limitations']))
    identity = snapshot.get('identity')
    require(opaque_id(project_id), 'invalid_project_id')
    require(isinstance(identity, dict) and identity.get('__typename') == 'ProjectV2'
            and identity.get('id') == project_id, 'project_mismatch')
    owner = identity.get('owner')
    require(count(identity.get('number')) and identity['number'] > 0 and text(identity.get('title'))
            and text(identity.get('url')) and type(identity.get('closed')) is bool)
    require(isinstance(owner, dict) and owner.get('__typename') in ('User', 'Organization') and text(owner.get('login')))
    owner_path = 'users' if owner['__typename'] == 'User' else 'orgs'
    require(identity['url'] == f"https://github.com/{owner_path}/{owner['login']}/projects/{identity['number']}", 'project_mismatch')
    fields, items = snapshot.get('fields'), snapshot.get('items')
    require(isinstance(fields, list) and isinstance(items, list))
    by_id = {}
    for field in fields:
        require(isinstance(field, dict) and opaque_id(field.get('id')) and text(field.get('name')) and text(field.get('dataType')))
        require(field['id'] not in by_id, 'duplicate_field_id')
        require(field.get('__typename') in ('ProjectV2Field', 'ProjectV2SingleSelectField', 'ProjectV2IterationField'))
        by_id[field['id']] = field
        if field['__typename'] == 'ProjectV2SingleSelectField':
            require(field['dataType'] == 'SINGLE_SELECT' and isinstance(field.get('options'), list))
            options = field['options']
            require(all(isinstance(option, dict) and opaque_id(option.get('id')) and text(option.get('name')) for option in options))
            require(len({option['id'] for option in options}) == len(options), 'duplicate_option_id')
    item_ids = set()
    for item in items:
        require(isinstance(item, dict) and opaque_id(item.get('id')) and type(item.get('isArchived')) is bool)
        require(item['id'] not in item_ids, 'duplicate_item_id')
        item_ids.add(item['id'])
        bound = set()
        for value in nodes(item.get('fieldValues')):
            require(text(value.get('__typename')))
            if value['__typename'] != 'ProjectV2ItemFieldSingleSelectValue':
                continue
            field = value.get('field')
            require(isinstance(field, dict) and opaque_id(field.get('id')) and field['id'] in by_id, 'invalid_value_binding')
            live = by_id[field['id']]
            require(live['__typename'] == 'ProjectV2SingleSelectField' and field.get('name') == live['name']
                    and field['id'] not in bound, 'invalid_value_binding')
            bound.add(field['id'])
            matches = [option for option in live['options'] if option['id'] == value.get('optionId')]
            require(len(matches) == 1 and value.get('name') == matches[0]['name'], 'invalid_value_binding')
        content = item.get('content')
        if content is None:
            continue
        require(isinstance(content, dict) and opaque_id(content.get('id')) and text(content.get('title')))
        kind = content.get('__typename')
        require(kind in ('Issue', 'PullRequest', 'DraftIssue'))
        if kind == 'DraftIssue':
            continue
        require(text(content.get('url')) and CONTENT_URL.fullmatch(content['url']))
        url = CONTENT_URL.fullmatch(content['url'])
        repository = content.get('repository')
        require(isinstance(repository, dict) and repository.get('nameWithOwner') == url[1]
                and url[1].split('/')[1] not in ('.', '..')
                and count(content.get('number')) and content['number'] == int(url[3]))
        require(url[2] == ('issues' if kind == 'Issue' else 'pull'), 'wrong_content_type')
        if kind == 'Issue':
            require(content.get('state') in ('OPEN', 'CLOSED'))
            for key, name in (('labels', 'name'), ('assignees', 'login')):
                require(all(text(value.get(name)) for value in nodes(content.get(key))))
        else:
            require(content.get('state') in ('OPEN', 'CLOSED', 'MERGED') and type(content.get('isDraft')) is bool)
    return fields, items


def build_plan(snapshot, project_id, updates):
    fields, items = validate_snapshot(snapshot, project_id)
    require(isinstance(updates, list) and len(updates) <= UPDATE_LIMIT, 'invalid_updates')
    requested, actions = {}, []
    for update in updates:
        require(isinstance(update, dict) and set(update) == {'contentURL', 'fieldName', 'optionName'}, 'invalid_update')
        require(all(text(value) for value in update.values()) and CONTENT_URL.fullmatch(update['contentURL']), 'invalid_update')
        key = (update['contentURL'], update['fieldName'])
        require(key not in requested or requested[key] == update['optionName'], 'conflicting_updates')
        if key in requested:
            continue
        requested[key] = update['optionName']
        members = [item for item in items if isinstance(item.get('content'), dict)
                   and item['content'].get('url') == update['contentURL']]
        require(len(members) == 1, 'missing_or_ambiguous_membership')
        item = members[0]
        require(not item['isArchived'], 'archived_item')
        content = item['content']
        require(content['__typename'] in ('Issue', 'PullRequest'), 'draft_item')
        matches = [field for field in fields if field['name'] == update['fieldName']]
        require(len(matches) == 1, 'missing_or_ambiguous_field')
        field = matches[0]
        require(field['__typename'] == 'ProjectV2SingleSelectField', 'wrong_field_type')
        options = [option for option in field['options'] if option['name'] == update['optionName']]
        require(len(options) == 1, 'missing_or_ambiguous_option')
        option = options[0]
        current = [value['optionId'] for value in item['fieldValues']['nodes']
                   if value['__typename'] == 'ProjectV2ItemFieldSingleSelectValue' and value['field']['id'] == field['id']]
        noop = bool(current) and current[0] == option['id']
        argv = None if noop else ['gh', 'project', 'item-edit', '--id', item['id'], '--project-id', project_id,
                                 '--field-id', field['id'], '--single-select-option-id', option['id']]
        actions.append({**update, 'operation': 'noop' if noop else 'update', 'argv': argv,
                        'itemId': item['id'], 'fieldId': field['id'], 'optionId': option['id']})
    return {'schemaVersion': 1, 'kind': 'project-update-plan', 'offline': True, 'executed': False,
            'projectId': project_id, 'snapshotProvenance': {key: snapshot[key] for key in
                ('schemaVersion', 'kind', 'readOnly', 'complete', 'identity', 'observedAt', 'pages', 'bytes', 'notice')},
            'requestedCount': len(updates), 'actions': actions, 'warning': WARNING}


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'ambiguous_json')
        result[key] = value
    return result


def invalid_constant(value):
    raise PlanError('invalid_json')


def load_input(path, limit):
    source = Path(path)
    require(source.is_absolute(), 'absolute_input_required')
    require(source.is_file(), 'input_not_regular')
    with source.open('rb') as stream:
        raw = stream.read(limit + 1)
    require(len(raw) <= limit, 'input_limit')
    try:
        value = json.loads(raw.decode('utf8'), object_pairs_hook=unique_object, parse_constant=invalid_constant)
    except (ValueError, UnicodeError, RecursionError) as error:
        raise PlanError('invalid_json') from error
    return value, hashlib.sha256(raw).hexdigest()


def main(argv=None):
    parser = Parser(description=__doc__)
    parser.add_argument('--snapshot', required=True)
    parser.add_argument('--project-id', required=True)
    parser.add_argument('--updates', required=True)
    try:
        args = parser.parse_args(argv)
        snapshot, source_hash = load_input(args.snapshot, SNAPSHOT_LIMIT)
        updates, updates_hash = load_input(args.updates, UPDATES_LIMIT)
        result = build_plan(snapshot, args.project_id, updates)
        result['inputSha256'] = {'snapshot': source_hash, 'updates': updates_hash}
        print(json.dumps(result, sort_keys=True))
        return 0
    except (PlanError, OSError) as error:
        code = str(error) if isinstance(error, PlanError) else 'input_unavailable'
        print(json.dumps({'schemaVersion': 1, 'kind': 'project-update-plan', 'executed': False, 'error': code}), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
