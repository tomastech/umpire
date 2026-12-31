#!/usr/bin/env python3
"""Coordinate cooperating runs using compare-and-swap updates to dedicated Git refs.

Never steals expired claims. The caller verifies the GitHub remote,
worktree, run identity and authorization before invoking this helper.
"""

import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import io
from itertools import islice
import json
import os
from pathlib import Path
from random import sample
import re
import subprocess
import sys
import time
from uuid import uuid4

if __name__ == '__main__':
    sys.dont_write_bytecode = True

from gh_snapshot import SnapshotError, _unique_object


LEGACY_PREFIX = 'refs/heads/umpire/claims/'
PREFIX = 'refs/notes/umpire/claims/'
STORAGE_REF = 'refs/notes/umpire/storage'
STORAGE_PATH = 'storage.json'
RECORD_PATH = 'claim.json'
LEASE_SECONDS = 900
RESOURCE = re.compile(r'[a-z0-9][a-z0-9-]{0,127}')
OID = re.compile(r'[0-9a-f]{40}|[0-9a-f]{64}')
RUN = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]{0,127}')
ACTIONS = ('acquire', 'renew', 'release')
BATCH_LIMIT = 100


class ClaimError(Exception):
    pass


class ClaimOccupied(ClaimError):
    pass


def git(*args, data=None, deadline=None):
    binary = isinstance(data, bytes)
    timeout = 60 if deadline is None else deadline - time.monotonic()
    if timeout <= 0:
        raise ClaimError('Cleanup time limit reached')
    try:
        result = subprocess.run(
            ['git', *args], input=data, text=not binary, capture_output=True, check=False, timeout=timeout,
            env={**os.environ, 'GIT_NO_REPLACE_OBJECTS': '1'}
        )
    except subprocess.TimeoutExpired as error:
        raise ClaimError(f'git {args[0]} timed out; read back before retrying') from error
    if result.returncode:
        # Git diagnostics may contain private remote URLs; do not echo them.
        raise ClaimError(f'git {args[0]} failed; outcome may be uncertain, read back before retrying')
    return result.stdout if binary else result.stdout.strip()


def now():
    return datetime.now(timezone.utc)


def stamp(value):
    return value.isoformat(timespec='seconds').replace('+00:00', 'Z')


def parse_clock(value):
    try:
        as_time = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if as_time.tzinfo is None:
            raise ValueError('timezone required')
        return as_time
    except (AttributeError, ValueError) as error:
        raise ClaimError('Malformed claim clock') from error


def validate_remote(remote):
    fetch_urls = git('remote', 'get-url', '--all', remote).splitlines()
    push_urls = git('remote', 'get-url', '--push', '--all', remote).splitlines()
    if len(fetch_urls) != 1 or fetch_urls != push_urls:
        raise ClaimError('Claims require one identical fetch/push endpoint; verify a dedicated remote')
    return hashlib.sha256(fetch_urls[0].encode()).hexdigest()


def inventory(remote, resource=None, deadline=None):
    resources = (resource,) if isinstance(resource, str) else resource or ('*',)
    found = git('ls-remote', '--refs', remote, STORAGE_REF,
                *(prefix + suffix for suffix in resources for prefix in (LEGACY_PREFIX, PREFIX)), deadline=deadline)
    refs = {}
    for line in found.splitlines():
        parts = line.split()
        if len(parts) != 2 or not OID.fullmatch(parts[0]):
            raise ClaimError('Malformed claim inventory')
        head, ref = parts
        if ref in refs:
            raise ClaimError('Ambiguous claim ref')
        if ref != STORAGE_REF:
            prefix = next((value for value in (PREFIX, LEGACY_PREFIX) if ref.startswith(value)), None)
            if prefix is None or not RESOURCE.fullmatch(ref[len(prefix):]):
                raise ClaimError('Malformed claim inventory')
        refs[ref] = head
    resources = [ref[len(prefix):] for ref in refs for prefix in (PREFIX, LEGACY_PREFIX) if ref.startswith(prefix)]
    if len(resources) != len(set(resources)):
        raise ClaimError('Claim exists in both namespaces; stop and resolve ownership')
    if STORAGE_REF not in refs and any(ref.startswith(PREFIX) for ref in refs):
        raise ClaimError('Notes claims require a verified storage cutover marker')
    return refs


def fetch_heads(remote, heads, deadline=None):
    if heads:
        git('fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--no-auto-maintenance',
            '--no-write-commit-graph', remote, *sorted(set(heads)), deadline=deadline)


def storage_config(head, content=None):
    try:
        record = json.loads(content if content is not None else git('show', f'{head}:{STORAGE_PATH}'),
                            object_pairs_hook=_unique_object)
        if (set(record) != {'version', 'prefix', 'legacy_prefix', 'repository', 'ruleset_id'}
                or type(record['version']) is not int or record['version'] != 1
                or record['prefix'] != PREFIX or record['legacy_prefix'] != LEGACY_PREFIX
                or not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', record['repository'])
                or type(record['ruleset_id']) is not int or record['ruleset_id'] <= 0):
            raise ValueError('invalid storage marker')
    except (ValueError, KeyError, TypeError, SnapshotError, RecursionError) as error:
        raise ClaimError('Malformed storage marker; stop and resolve cutover') from error
    return record


def ensure_storage(remote):
    import migrate_claims
    try:
        return migrate_claims.ensure_storage(remote)
    except (migrate_claims.SnapshotError, OSError, ValueError, TypeError, RecursionError) as error:
        raise ClaimError('Cannot verify claim storage. Check GitHub access and repository rules, then retry') from error


def migrate_released(remote):
    try:
        ensure_storage(remote)
    except ClaimError as error:
        print(f'Claim release confirmed. Migration pending: {error}', file=sys.stderr)


def record_at(ref, head, resource, content):
    try:
        record = json.loads(content, object_pairs_hook=_unique_object)
        expires = datetime.fromisoformat(record['expires_at'].replace('Z', '+00:00'))
        if (
            type(record['version']) is not int or record['version'] != 1
            or record['resource'] != resource
            or record['state'] not in ('active', 'released')
            or not isinstance(record['run'], str)
            or not isinstance(record['project'], str)
            or not isinstance(record['scope'], list)
            or not all(isinstance(value, str) for value in record['scope'])
            or expires.tzinfo is None
        ):
            raise ValueError('invalid record')
    except (ValueError, KeyError, TypeError, AttributeError, SnapshotError, RecursionError) as error:
        raise ClaimError('Malformed claim; stop and resolve ownership') from error
    return {**record, 'token': head, 'ref': ref, 'expired': expires <= now()}


def blobs(refs, remote=None, deadline=None):
    pending = iter(refs.items())
    while batch := dict(islice(pending, BATCH_LIMIT)):
        missing = {}
        yield from read_blobs(batch, missing if remote else None, deadline)
        if missing:
            fetch_heads(remote, missing.values(), deadline)
            yield from read_blobs(missing, deadline=deadline)


def read_blobs(refs, missing=None, deadline=None):
    queries = ''.join(f'{head}:{STORAGE_PATH if ref == STORAGE_REF else RECORD_PATH} {ref}\n'
                      for ref, head in refs.items())
    raw = git('cat-file', '--batch=%(objecttype) %(objectsize) %(rest)', data=queries.encode(), deadline=deadline)
    stream = io.BytesIO(raw)
    for ref, head in refs.items():
        header = stream.readline().split()
        path = STORAGE_PATH if ref == STORAGE_REF else RECORD_PATH
        if missing is not None and header == [f'{head}:{path}'.encode(), b'missing']:
            missing[ref] = head
            continue
        if (len(header) != 3 or header[0] != b'blob' or header[2] != ref.encode()
                or not header[1].isdigit() or len(header[1]) > 18):
            raise ClaimError('Missing or malformed claim blob')
        size = int(header[1])
        content = stream.read(size)
        if len(content) != size or stream.read(1) != b'\n':
            raise ClaimError('Incomplete claim blob')
        try:
            yield ref, head, content.decode('utf-8')
        except UnicodeDecodeError as error:
            raise ClaimError('Invalid claim encoding') from error
    if stream.read(1):
        raise ClaimError('Unexpected claim data')


def snapshot(remote, resources=None):
    refs = inventory(remote, resources)
    records = []
    for ref, head, content in blobs(refs, remote):
        if ref == STORAGE_REF:
            storage_config(head, content)
        else:
            records.append(record_at(ref, head, ref.rsplit('/', 1)[1], content))
    return refs, sorted(records, key=lambda record: record['ref'])


def read_claims(remote, resources):
    refs, records = snapshot(remote, resources)
    return PREFIX if STORAGE_REF in refs else LEGACY_PREFIX, {r['resource']: r for r in records}


def preflight(remote, resources):
    import migrate_claims
    refs, records = snapshot(remote, resources)
    head = refs.get(STORAGE_REF)
    status = 'setup-required'
    if head:
        config = storage_config(head)
        endpoint = migrate_claims.remote_repository(remote)
        if not endpoint or config['repository'].casefold() != endpoint.casefold():
            raise ClaimError('Storage/repository mismatch')
        try:
            migrate_claims.verify_guard(endpoint, config['ruleset_id'])
            status = 'verified'
        except migrate_claims.HiddenBypassActors:
            status = 'ruleset-access-required'
        except (migrate_claims.claim.ClaimError, migrate_claims.SnapshotError, OSError):
            status = 'unconfirmed'
    return {'fence': status, 'claims': {r['resource']: r for r in records}}


def read_claim(remote, resource):
    _, found = read_claims(remote, (resource,))
    return found.get(resource)


def list_claims(remote):
    return snapshot(remote)[1]


def cleanup_released(remote, refs, reserved):
    setting = os.environ.get('UMPIRE_CLAIM_RETENTION_DAYS', '7')
    if not refs or setting == '0':
        return
    try:
        if not re.fullmatch(r'[1-9][0-9]{0,3}', setting):
            raise ClaimError('Set UMPIRE_CLAIM_RETENTION_DAYS to 0 through 9999')
        cutoff = now() - timedelta(days=int(setting))
        deadline = time.monotonic() + 8
        candidates = [ref for ref in refs if ref.startswith(PREFIX) and ref[len(PREFIX):] not in reserved]
        if len(candidates) > BATCH_LIMIT:
            candidates = sample(candidates, BATCH_LIMIT)
        stale = {}
        for ref, head, content in blobs({ref: refs[ref] for ref in candidates}, remote, deadline):
            record = record_at(ref, head, ref[len(PREFIX):], content)
            if record['state'] != 'released':
                continue
            released = parse_clock(record.get('updated_at'))
            if released <= cutoff and parse_clock(record['expires_at']) - released == timedelta(seconds=LEASE_SECONDS):
                stale[ref] = head
        if not stale:
            return
        git('push', '--atomic', '--porcelain', '--no-follow-tags',
            *(f'--force-with-lease={ref}:{head}' for ref, head in stale.items()),
            remote, *(f':{ref}' for ref in stale), deadline=deadline)
        if stale.keys() & inventory(remote, [ref[len(PREFIX):] for ref in stale], deadline).keys():
            raise ClaimError('A cleanup target is still present or has been reacquired')
    except (ClaimError, OSError) as error:
        print(f'Acquisition confirmed. Released claim cleanup deferred: {error}', file=sys.stderr)


def previous_claim(current, run, action, expected):
    if action == 'acquire':
        if current and current['state'] != 'released':
            raise ClaimOccupied('Claim occupied, even if expired; coordinate release or explicit recovery')
        return current['token'] if current else None
    if (current is None or current['state'] != 'active'
            or current['run'] != run or current['token'] != expected):
        raise ClaimError('Ownership/token mismatch; stop affected work')
    return expected


def claim_commit(resource, run, action, parent, project, scope, clock, batch_id=None):
    record = {
        'version': 1,
        'resource': resource,
        'run': run,
        'state': 'released' if action == 'release' else 'active',
        'updated_at': stamp(clock),
        'expires_at': stamp(clock + timedelta(seconds=LEASE_SECONDS)),
        'project': project,
        'scope': scope,
    }
    blob = git('hash-object', '-w', '--stdin', data=json.dumps(record, sort_keys=True) + '\n')
    tree = git('mktree', data=f'100644 blob {blob}\t{RECORD_PATH}\n')
    commit_args = ['commit-tree', tree]
    if parent:
        commit_args.extend(['-p', parent])
    subject = f'chore(umpire): {action} {resource}'
    if batch_id:
        subject += f'\n\nUmpire-Claim-Batch: {batch_id}'
    else:
        # Same-second retries must not look like an already up-to-date Git push.
        subject += f'\n\nUmpire-Claim-Operation: {uuid4()}'
    return git(*commit_args, data=subject + '\n')


def valid_metadata(project, scope):
    # Match the runtime's UTF-16 limits before publishing a claim.
    def bounded(value):
        return isinstance(value, str) and len(value.encode('utf-16-le')) <= 400
    try:
        return (bounded(project) and isinstance(scope, list) and len(scope) <= 30
                and all(bounded(value) and value and not value.startswith(('/', '\\', '~', 'file:'))
                        and not re.match(r'^[A-Za-z]:', value) and '://' not in value and '..' not in value
                        for value in scope))
    except UnicodeEncodeError:
        return False


def check_publication(project, scope, run, resources):
    directory = Path(__file__).resolve().parent
    policy = directory / 'publication.ts'
    if not policy.is_file():
        policy = directory.parent / 'runtime' / 'publication.ts'
    try:
        result = subprocess.run(
            ['bun', '-e', 'const policy = await import(process.argv[1]); policy.assertPublishable(await Bun.stdin.json())',
             policy.as_uri()], cwd=directory, text=True, capture_output=True, timeout=15,
            input=json.dumps([project, scope, run, resources]))
    except (OSError, subprocess.TimeoutExpired) as error:
        raise ClaimError('Cannot check claim metadata. Verify Bun and the Umpire installation.') from error
    if result.returncode:
        raise ClaimError('Claim publication withheld. Use public-safe project and scope identifiers and verify the installation.')


def update(remote, resource, run, action, expected=None, project='', scope=None):
    if action == 'acquire':
        if not valid_metadata(project, [] if scope is None else scope):
            raise ClaimError('Claim publication withheld. Check the project and scope names and lengths.')
        check_publication(project, scope, run, [resource])
        refs = ensure_storage(remote)
    destination, found = read_claims(remote, (resource,))
    current = found.get(resource)
    parent = previous_claim(current, run, action, expected)
    if action != 'acquire':
        project, scope = current['project'], current['scope']
    token = claim_commit(resource, run, action, parent, project, scope or [], now())
    ref = current['ref'] if current else destination + resource
    if action == 'acquire' and (destination != PREFIX or not ref.startswith(PREFIX)):
        raise ClaimError('Claim storage changed. Refresh ownership before acquisition')
    # Empty expected SHA means create only if absent. Updates require the exact
    # observed head, so concurrent acquire/renew/release cannot both succeed.
    git(
        'push', '--porcelain', '--no-follow-tags',
        f'--force-with-lease={ref}:{parent or ""}', remote, f'{token}:{ref}'
    )
    result = read_claim(remote, resource)
    if result is None or result['token'] != token:
        raise ClaimError('Claim changed during readback; stop affected work')
    if action == 'acquire':
        cleanup_released(remote, refs, [resource])
    if action == 'release' and result['ref'].startswith(LEGACY_PREFIX):
        migrate_released(remote)
        result = read_claim(remote, resource)
        if not result or result['token'] != token:
            raise ClaimError('Claim changed during release readback. Inspect the new owner')
    return result


def batch_resources(resources):
    if (not 1 <= len(resources) <= BATCH_LIMIT or any(not isinstance(key, str)
            or not RESOURCE.fullmatch(key) for key in resources) or len(set(resources)) != len(resources)):
        raise ClaimError('Expected unique canonical resources in a bounded batch')
    return resources


def valid_oid(value):
    return isinstance(value, str) and OID.fullmatch(value) is not None


def load_batch_file(path):
    source = Path(path)
    if not source.is_absolute() or not source.is_file() or source.is_symlink():
        raise ClaimError('Use an absolute path to a regular batch file')
    with source.open('rb') as stream:
        raw = stream.read(131073)
    if len(raw) > 131072:
        raise ClaimError('Claim batch file is too large')
    try:
        value = json.loads(raw)
    except (ValueError, RecursionError) as error:
        raise ClaimError('Invalid claim batch JSON') from error
    if not isinstance(value, dict):
        raise ClaimError('Expected a claim batch object')
    return value


def save_receipt(path, receipt):
    target = Path(path)
    if not target.is_absolute():
        raise ClaimError('Use an absolute path for the claim receipt')
    with os.fdopen(os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), 'w') as stream:
        json.dump(receipt, stream, sort_keys=True)
        stream.flush()
        os.fsync(stream.fileno())
    directory = os.open(target.parent, os.O_RDONLY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def batch_receipt_changes(endpoint, receipt):
    changes = receipt.get('changes')
    if (receipt.get('version') != 1 or receipt.get('endpoint') != endpoint
            or not isinstance(receipt.get('run'), str) or not RUN.fullmatch(receipt['run'])
            or not isinstance(receipt.get('batchId'), str) or not isinstance(changes, list)
            or not all(isinstance(change, dict) for change in changes)
            or receipt.get('action') not in ACTIONS):
        raise ClaimError('Invalid claim batch receipt or remote identity changed')
    batch_resources([change.get('resource') for change in changes])
    for change in changes:
        if (change.get('ref') not in [prefix + change['resource'] for prefix in (LEGACY_PREFIX, PREFIX)]
                or not valid_oid(change.get('token'))
                or (change.get('previous') is not None and not valid_oid(change['previous']))
                or (receipt['action'] == 'renew' and not isinstance(change.get('priorExpiry'), str))):
            raise ClaimError('Invalid claim batch change in receipt')
    return changes


def batch_readback(remote, endpoint, receipt, resources=()):
    changes = batch_receipt_changes(endpoint, receipt)
    keys = [change['resource'] for change in changes]
    _, observed = read_claims(remote, batch_resources([*keys, *resources]))
    claims, lease_gap = [], False
    state = 'released' if receipt['action'] == 'release' else 'active'
    for change in changes:
        claim = observed.get(change['resource'])
        allowed = {change['ref']}
        if state == 'released' and change['ref'].startswith(LEGACY_PREFIX):
            allowed.add(PREFIX + change['resource'])
        if (not claim or claim['ref'] not in allowed or claim['token'] != change['token']
                or claim['run'] != receipt['run'] or claim['state'] != state):
            raise ClaimError('Claim batch is unconfirmed; do not replay its receipt')
        if receipt['action'] == 'renew' and now() >= parse_clock(change['priorExpiry']):
            lease_gap = True
        claims.append(claim)
    result = {'batchId': receipt['batchId'], 'claims': claims, 'leaseGap': lease_gap}
    if resources:
        result['observed'] = {key: observed[key] for key in resources if key in observed}
    return result


def batch_update(remote, endpoint, request, receipt_path):
    run, action, requests = request.get('run'), request.get('action'), request.get('claims')
    project, scope = request.get('project', ''), request.get('scope', [])
    if (not isinstance(run, str) or not RUN.fullmatch(run) or action not in ACTIONS
            or not isinstance(requests, list) or not all(isinstance(row, dict) for row in requests)
            or not valid_metadata(project, scope)):
        raise ClaimError('Invalid claim batch request')
    resources = batch_resources([row.get('resource') for row in requests])
    for row in requests:
        if set(row) != {'resource', 'expect'} or (row['expect'] is not None and not valid_oid(row['expect'])):
            raise ClaimError('Invalid expected token in claim batch')
    if action == 'acquire':
        check_publication(project, scope, run, resources)
        refs = ensure_storage(remote)
    destination, current = read_claims(remote, resources)
    previous = []
    for row in requests:
        claim = current.get(row['resource'])
        expected = row.get('expect')
        parent = previous_claim(claim, run, action, expected)
        if parent != expected:
            raise ClaimError('Claim batch expected token changed; refresh ownership')
        previous.append((row['resource'], claim, parent))
    changes, clock, batch_id = [], now(), str(uuid4())
    for resource, claim, parent in previous:
        label, areas = (project, scope) if action == 'acquire' else (claim['project'], claim['scope'])
        ref = claim['ref'] if claim else destination + resource
        if action == 'acquire' and (destination != PREFIX or not ref.startswith(PREFIX)):
            raise ClaimError('Claim storage changed. Refresh ownership before acquisition')
        token = claim_commit(resource, run, action, parent, label, areas, clock, batch_id)
        changes.append({'resource': resource, 'ref': ref, 'token': token, 'previous': parent,
                        'priorExpiry': claim['expires_at'] if claim else None})
    receipt = {'version': 1, 'batchId': batch_id, 'endpoint': endpoint, 'run': run,
               'action': action, 'changes': changes}
    save_receipt(receipt_path, receipt)
    git('push', '--atomic', '--porcelain', '--no-follow-tags',
        *(f"--force-with-lease={change['ref']}:{change['previous'] or ''}" for change in changes),
        remote, *(f"{change['token']}:{change['ref']}" for change in changes))
    result = batch_readback(remote, endpoint, receipt)
    if action == 'acquire':
        cleanup_released(remote, refs, resources)
    if action == 'release' and any(change['ref'].startswith(LEGACY_PREFIX) for change in changes):
        migrate_released(remote)
        return batch_readback(remote, endpoint, receipt)
    return result


def batch_request(args, endpoint):
    if args.request:
        if args.batch_action or args.claim or args.from_receipt:
            raise ClaimError('Use either a batch request file or inline batch arguments')
        return load_batch_file(args.request)
    if args.resource or args.expect:
        raise ClaimError('Use --claim RESOURCE[=TOKEN] for inline batch selections')
    if not args.batch_action or not args.claim:
        raise ClaimError('Inline batch requires --batch-action and a claim selection')
    confirmed = {}
    if args.from_receipt:
        receipt = load_batch_file(args.from_receipt)
        changes = batch_receipt_changes(endpoint, receipt)
        if args.batch_action == 'acquire' or receipt['action'] == 'release' or receipt['run'] != args.run:
            raise ClaimError('An earlier active receipt must belong to the same run and remote')
        confirmed = {change['resource']: change['token'] for change in changes}
    claims = []
    for selected in args.claim:
        resource, equals, token = selected.partition('=')
        expected = token if equals else confirmed.get(resource)
        if equals and not valid_oid(token):
            raise ClaimError('Invalid inline expected claim token')
        if args.batch_action != 'acquire' and expected is None:
            raise ClaimError('Renew/release requires an explicit token or a matching receipt entry')
        claims.append({'resource': resource, 'expect': expected})
    return {'action': args.batch_action, 'run': args.run, 'project': args.project,
            'scope': args.scope, 'claims': claims}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('status', 'list', *ACTIONS, 'batch', 'batch-status', 'batch-readback', 'preflight'))
    parser.add_argument('--remote', required=True, help='Previously verified configured GitHub remote name')
    parser.add_argument('--resource', action='append', default=[],
                        help='Canonical scope key; repeat for batch-status, extra batch-readback observations or preflight')
    parser.add_argument('--run', help='Unique run UUID; not the shared GitHub login')
    parser.add_argument('--expect', help='Last confirmed claim head token, required for renew/release')
    parser.add_argument('--project', default='', help='Public-safe project identity for peer discovery')
    parser.add_argument('--scope', action='append', default=[], help='Public-safe feature/path scope; repeatable')
    parser.add_argument('--request', help='Absolute JSON request path for batch')
    parser.add_argument('--receipt', help='Absolute private receipt path for batch or batch-readback')
    parser.add_argument('--batch-action', choices=ACTIONS, help='Action for an inline batch')
    parser.add_argument('--claim', action='append', default=[], help='Inline batch resource or resource=token; repeatable')
    parser.add_argument('--from-receipt', help='Earlier private batch receipt for selected renew/release tokens')
    args = parser.parse_args()
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', args.remote):
        parser.error('remote must be a configured name, not a URL or option')
    if args.action in ('status', *ACTIONS) and (len(args.resource) != 1 or not RESOURCE.fullmatch(args.resource[0])):
        parser.error('resource must be a canonical lowercase scope key')
    if args.action in ACTIONS and not RUN.fullmatch(args.run or ''):
        parser.error('a unique run identity is required')
    if args.action in ('renew', 'release') and not valid_oid(args.expect):
        parser.error('renew/release requires the last confirmed token')
    if args.action in ('batch', 'batch-readback') and not args.receipt:
        parser.error('batch and batch-readback require --receipt')
    if args.action != 'batch' and (args.batch_action or args.claim or args.from_receipt):
        parser.error('inline batch arguments require the batch action')
    started = time.monotonic()
    try:
        endpoint = validate_remote(args.remote)
        if args.action == 'list':
            result = list_claims(args.remote)
        elif args.action == 'status':
            result = read_claim(args.remote, args.resource[0])
        elif args.action == 'batch-status':
            _, result = read_claims(args.remote, batch_resources(args.resource))
        elif args.action == 'preflight':
            result = preflight(args.remote, batch_resources(args.resource))
        elif args.action == 'batch':
            result = batch_update(args.remote, endpoint, batch_request(args, endpoint), args.receipt)
        elif args.action == 'batch-readback':
            result = batch_readback(args.remote, endpoint, load_batch_file(args.receipt), args.resource)
        else:
            result = update(
                args.remote, args.resource[0], args.run, args.action,
                expected=args.expect, project=args.project, scope=args.scope
            )
        print(json.dumps(result, sort_keys=True))
    except ClaimError as error:
        result = {'error': str(error)}
        if isinstance(error, ClaimOccupied):
            result.update(status='occupied', elapsedMs=round((time.monotonic() - started) * 1000))
        print(json.dumps(result), file=sys.stderr)
        return 1
    except OSError:
        print(json.dumps({'error': 'Claim file operation failed'}), file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.modules['claim'] = sys.modules[__name__]
    sys.exit(main())
