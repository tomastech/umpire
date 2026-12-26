#!/usr/bin/env python3
"""Prepare non-branch claims and preserve legacy ownership and history.

Only released legacy claims move. A verified server-side creation fence prevents
old clients from recreating migrated branches; existing active claims stay usable.
Only ensure may create the dedicated rule. Existing rules are never edited.
"""

import argparse
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys

import claim
from gh_snapshot import SnapshotError, _run_gh, _unique_object


MAX_BATCH = 256
PLAN_LIMIT = 1024 * 1024


class HiddenBypassActors(claim.ClaimError):
    pass


def require(condition, message):
    if not condition:
        raise claim.ClaimError(message)


def read_api(endpoint):
    output, _ = _run_gh(['api', '--hostname', 'github.com', endpoint], 30, PLAN_LIMIT)
    try:
        return json.loads(output.decode('utf8'), object_pairs_hook=_unique_object)
    except (ValueError, UnicodeError, RecursionError) as error:
        raise claim.ClaimError('Malformed GitHub response') from error


def remote_repository(remote):
    claim.validate_remote(remote)
    endpoint = claim.git('remote', 'get-url', remote)
    match = re.fullmatch(
        r'(?:https://github[.]com/|git@github[.]com:|ssh://git@github[.]com/)'
        r'([A-Za-z0-9-]+/[A-Za-z0-9_.-]+?)(?:[.]git)?', endpoint
    )
    return match[1] if match and match[1].split('/')[1] not in ('.', '..') else None


def repository_identity(remote, repository):
    endpoint = remote_repository(remote)
    require(endpoint and endpoint.casefold() == repository.casefold(), 'Remote/repository mismatch')
    identity = read_api(f'repos/{repository}')
    require(isinstance(identity, dict) and isinstance(identity.get('full_name'), str)
            and identity['full_name'].casefold() == repository.casefold(),
            'GitHub repository mismatch')
    return identity['full_name']


def guard_spec():
    return {
        'name': 'Umpire legacy claim creation fence', 'target': 'branch', 'enforcement': 'active',
        'bypass_actors': [],
        'conditions': {'ref_name': {'include': [claim.LEGACY_PREFIX + '*'], 'exclude': []}},
        'rules': [{'type': 'creation'}]
    }


def verify_guard(repository, ruleset_id):
    require(type(ruleset_id) is int and ruleset_id > 0, 'A verified creation-fence ruleset ID is required')
    guard = read_api(f'repos/{repository}/rulesets/{ruleset_id}')
    require(isinstance(guard, dict), 'Missing legacy creation fence')
    if 'bypass_actors' not in guard:
        raise HiddenBypassActors(
            'GitHub withheld bypass actors. Verifying claim storage requires write access to this ruleset'
        )
    spec = guard_spec()
    require(guard.get('id') == ruleset_id and all(guard.get(key) == value for key, value in spec.items() if key != 'name'),
            'Legacy fence must be active, creation-only, exact-scope and have no bypass actors')


def find_guard(repository):
    endpoint = f'repos/{repository}/rulesets'
    name = guard_spec()['name']
    for page in range(1, 21):
        rules = read_api(f'{endpoint}?includes_parents=false&per_page=100&page={page}')
        require(isinstance(rules, list) and all(isinstance(rule, dict) for rule in rules),
                'Malformed repository ruleset list')
        for rule in rules:
            if rule.get('name') == name:
                verify_guard(repository, rule.get('id'))
                return rule['id']
        if len(rules) < 100:
            return None
    raise claim.ClaimError('Too many rulesets to confirm claim storage')


def ensure_guard(repository):
    existing = find_guard(repository)
    if existing:
        return existing
    details = read_api(f'repos/{repository}')
    require(isinstance(details, dict) and isinstance(details.get('permissions'), dict)
            and details['permissions'].get('admin') is True,
            'A repository administrator must enable the Umpire legacy claim creation fence')
    try:
        subprocess.run(['gh', 'api', '--hostname', 'github.com', '--method', 'POST',
                        f'repos/{repository}/rulesets', '--input', '-'],
                       input=json.dumps(guard_spec()), text=True, timeout=30,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        pass
    created = find_guard(repository)
    require(created, 'Could not verify the Umpire creation fence. Check repository rule permissions')
    return created


def snapshot(remote):
    refs = claim.inventory(remote)
    claim.fetch_heads(remote, list(refs.values()))
    claim.storage(refs)
    records = [claim.record_at(ref, head, ref[len(prefix):]) for ref, head in sorted(refs.items())
               for prefix in (claim.LEGACY_PREFIX, claim.PREFIX) if ref.startswith(prefix)]
    return refs, records


def make_plan(remote, repository):
    repository = repository_identity(remote, repository)
    refs, records = snapshot(remote)
    legacy = [record for record in records if record['ref'].startswith(claim.LEGACY_PREFIX)]
    released = [record for record in legacy if record['state'] == 'released']
    return {
        'schemaVersion': 1, 'repository': repository, 'storageHead': refs.get(claim.STORAGE_REF),
        'moves': [{'resource': row['resource'], 'head': row['token']} for row in released[:MAX_BATCH]],
        'activeLegacyClaims': len(legacy) - len(released), 'remainingReleasedClaims': max(0, len(released) - MAX_BATCH),
        'requiredGuard': guard_spec()
    }


def validate_plan(plan):
    require(isinstance(plan, dict) and set(plan) == {
        'schemaVersion', 'repository', 'storageHead', 'moves', 'activeLegacyClaims',
        'remainingReleasedClaims', 'requiredGuard'
    }, 'Malformed migration plan')
    require(type(plan['schemaVersion']) is int and plan['schemaVersion'] == 1
            and isinstance(plan['repository'], str) and plan['requiredGuard'] == guard_spec(), 'Malformed migration plan')
    require(plan['storageHead'] is None or isinstance(plan['storageHead'], str)
            and re.fullmatch(r'[0-9a-f]{40}|[0-9a-f]{64}', plan['storageHead']), 'Malformed storage expectation')
    require(all(type(plan[key]) is int and plan[key] >= 0
                for key in ('activeLegacyClaims', 'remainingReleasedClaims')), 'Malformed migration counts')
    moves = plan['moves']
    require(isinstance(moves, list) and len(moves) <= MAX_BATCH, 'Migration batch exceeds limit')
    for row in moves:
        require(isinstance(row, dict) and set(row) == {'resource', 'head'}
                and isinstance(row['resource'], str) and re.fullmatch(r'[a-z0-9][a-z0-9-]{0,127}', row['resource'])
                and isinstance(row['head'], str) and re.fullmatch(r'[0-9a-f]{40}|[0-9a-f]{64}', row['head']),
                'Malformed migration target')
    require(len({row['resource'] for row in moves}) == len(moves), 'Duplicate migration target')


def marker(repository, ruleset_id):
    record = {'version': 1, 'prefix': claim.PREFIX, 'legacy_prefix': claim.LEGACY_PREFIX,
              'repository': repository, 'ruleset_id': ruleset_id}
    blob = claim.git('hash-object', '-w', '--stdin', data=json.dumps(record, sort_keys=True) + '\n')
    tree = claim.git('mktree', data=f'100644 blob {blob}\t{claim.STORAGE_PATH}\n')
    return claim.git('commit-tree', tree, data='chore(umpire): use non-branch coordination refs\n')


def apply_plan(remote, plan, ruleset_id):
    validate_plan(plan)
    repository = repository_identity(remote, plan['repository'])
    verify_guard(repository, ruleset_id)
    refs, records = snapshot(remote)
    require(refs.get(claim.STORAGE_REF) == plan['storageHead'], 'Storage changed; prepare a fresh plan')
    if plan['storageHead']:
        config = json.loads(claim.git('show', f'{plan["storageHead"]}:{claim.STORAGE_PATH}'))
        require(config['repository'].casefold() == repository.casefold() and config['ruleset_id'] == ruleset_id,
                'Storage/repository/fence mismatch')
    current = {record['resource']: record for record in records}
    for row in plan['moves']:
        record = current.get(row['resource'])
        require(record is not None and record['ref'] == claim.LEGACY_PREFIX + row['resource']
                and record['token'] == row['head'] and record['state'] == 'released',
                'A planned claim changed or became active; prepare a fresh plan')
    leases, updates = [], []
    storage_head = plan['storageHead']
    if storage_head is None:
        storage_head = marker(repository, ruleset_id)
        leases.append(f'--force-with-lease={claim.STORAGE_REF}:')
        updates.append(f'{storage_head}:{claim.STORAGE_REF}')
    for row in plan['moves']:
        resource, head = row['resource'], row['head']
        old, new = claim.LEGACY_PREFIX + resource, claim.PREFIX + resource
        # Backup ref names are commit-addressed and never appear as branches.
        claim.git('update-ref', 'refs/umpire-migration-backup/' + head, head)
        leases.extend([f'--force-with-lease={old}:{head}', f'--force-with-lease={new}:'])
        updates.extend([f'{head}:{new}', ':' + old])
    if updates:
        # All-or-nothing: an intervening owner update rejects the whole batch.
        # No fallback to separate copy/delete operations is permitted.
        verify_guard(repository, ruleset_id)
        claim.git('push', '--atomic', '--porcelain', '--no-follow-tags', *leases, remote, *updates)
    after = claim.inventory(remote)
    require(after.get(claim.STORAGE_REF) == storage_head, 'Uncertain cutover; inspect remote before retrying')
    for row in plan['moves']:
        require(claim.LEGACY_PREFIX + row['resource'] not in after
                and after.get(claim.PREFIX + row['resource']) == row['head'],
                'Uncertain migration readback; inspect remote before retrying')
    return {'repository': repository, 'migrated': len(plan['moves']),
            'remainingLegacyClaims': sum(ref.startswith(claim.LEGACY_PREFIX) for ref in after),
            'storageHead': storage_head}


def ensure_storage(remote, repository=None):
    endpoint = remote_repository(remote)
    if repository:
        require(endpoint and endpoint.casefold() == repository.casefold(), 'Remote/repository mismatch')
    if not endpoint:
        local = Path(claim.git('remote', 'get-url', remote))
        require(local.is_absolute() and local.is_dir()
                and claim.git('config', '--file', str(local / 'config'), '--get-all', 'receive.hideRefs')
                == claim.LEGACY_PREFIX.rstrip('/'),
                'Claim migration needs a verified GitHub remote and legacy branch creation fence')
    refs = claim.inventory(remote)
    head = refs.get(claim.STORAGE_REF)
    if head:
        claim.fetch_heads(remote, [head])
        config = claim.storage_config(head)
        require(not endpoint or config['repository'].casefold() == endpoint.casefold(),
                'Storage/repository mismatch')
        if not any(ref.startswith(claim.LEGACY_PREFIX) for ref in refs):
            if endpoint:
                verify_guard(endpoint, config['ruleset_id'])
            return
    require(endpoint, 'Claim migration needs a verified GitHub remote and legacy branch creation fence')
    plan = make_plan(remote, endpoint)
    if plan['storageHead']:
        config = claim.storage_config(plan['storageHead'])
        require(config['repository'].casefold() == endpoint.casefold(), 'Storage/repository mismatch')
        ruleset = config['ruleset_id']
        if not plan['moves']:
            verify_guard(endpoint, ruleset)
            return
    else:
        ruleset = ensure_guard(plan['repository'])
    while plan['moves'] or not plan['storageHead']:
        try:
            apply_plan(remote, plan, ruleset)
        except claim.ClaimError:
            after = make_plan(remote, endpoint)
            if not after['storageHead'] or after['moves']:
                raise
            config = claim.storage_config(after['storageHead'])
            if config['repository'].casefold() != endpoint.casefold():
                raise
            observed = claim.inventory(remote)
            if observed.get(claim.STORAGE_REF) != after['storageHead'] or any(
                observed.get(claim.PREFIX + row['resource']) != row['head'] for row in plan['moves']
            ):
                raise
            verify_guard(endpoint, config['ruleset_id'])
            return
        if not plan['remainingReleasedClaims']:
            return
        plan = make_plan(remote, endpoint)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['plan', 'apply', 'ensure'])
    parser.add_argument('--remote', required=True)
    parser.add_argument('--repo', help='Verified owner/repository, required for planning')
    parser.add_argument('--plan', type=Path, help='Saved JSON plan, required for apply')
    parser.add_argument('--ruleset-id', type=int, help='Existing exact-scope GitHub creation-fence ruleset')
    args = parser.parse_args(argv)
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', args.remote):
        parser.error('remote must be a configured name')
    try:
        if args.action == 'ensure':
            require(args.repo, 'Setup requires an explicit repository')
            ensure_storage(args.remote, args.repo)
            result = {'storage': 'ready'}
        elif args.action == 'plan':
            require(args.repo is not None, 'Planning requires --repo')
            result = make_plan(args.remote, args.repo)
        else:
            require(args.plan is not None and args.plan.is_absolute(), 'Apply requires an absolute saved plan path')
            descriptor = os.open(args.plan, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
            with os.fdopen(descriptor, 'rb') as stream:
                require(stat.S_ISREG(os.fstat(stream.fileno()).st_mode), 'Plan must be a regular file')
                data = stream.read(PLAN_LIMIT + 1)
            require(len(data) <= PLAN_LIMIT, 'Migration plan exceeds limit')
            result = apply_plan(args.remote, json.loads(data, object_pairs_hook=_unique_object), args.ruleset_id)
        print(json.dumps(result, sort_keys=True))
        return 0
    except HiddenBypassActors as error:
        print(json.dumps({'error': str(error)}), file=sys.stderr)
        return 1
    except (claim.ClaimError, SnapshotError, OSError, ValueError, TypeError, RecursionError):
        # Never expose local paths, remote diagnostics, credentials or raw JSON.
        print(json.dumps({'error': 'Migration stopped; inspect the plan, fence and remote state before retrying'}),
              file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
