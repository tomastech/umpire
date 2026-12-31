#!/usr/bin/env python3
"""Name Umpire checkouts and manage explicitly enrolled worktrees."""

from contextlib import contextmanager, nullcontext
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import socket
import stat
import sys
from tempfile import NamedTemporaryFile

from delivery_proof import (
    GitReader, Parser, ProofError, SHA, prove_observation, read_input,
    require, target_branch, verify_remote,
)
from gh_snapshot import Client, SnapshotError, _run_gh, claims_snapshot

RUN_ID = re.compile(r'[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}')


def ticket_name(args):
    ticket = args.ticket.lower()
    if re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}', ticket):
        ticket = 'u-' + ticket[:8]
    else:
        require(re.fullmatch(r'[a-z][a-z0-9_]*-[1-9][0-9]*', ticket), 'invalid_ticket_key')
    description = re.sub(r'[^a-z0-9]+', '-', args.description.lower()).strip('-')
    require(description, 'empty_short_description')
    name = f'{ticket}-{args.type}-{description}'
    # Match the run contract's deliveryBranch limit.
    require(len(name) <= 200, 'worktree_name_too_long')
    return {'branch': name, 'directory': name}


def absolute(path):
    require(path and Path(path).is_absolute(), 'absolute_path_required')
    return Path(path).resolve()


def inventory(git):
    rows = []
    for entry in git.read('worktree', 'list', '--porcelain', '-z').split('\0\0'):
        if not entry:
            continue
        fields = dict(line.partition(' ')[::2] for line in entry.strip('\0').split('\0'))
        require('worktree' in fields, 'invalid_worktree_inventory')
        rows.append({
            'path': fields['worktree'], 'head': fields.get('HEAD'),
            'branch': fields.get('branch'), 'locked': 'locked' in fields,
            'prunable': 'prunable' in fields, 'bare': 'bare' in fields,
        })
    require(rows, 'invalid_worktree_inventory')
    return rows


def identity(path):
    info = Path(path).lstat()
    require(stat.S_ISDIR(info.st_mode), 'worktree_identity_changed')
    return [str(path), info.st_dev, info.st_ino]


def raise_walk_error(error):
    raise error


def filesystem_blocker(path):
    root = Path(path)
    if sys.platform.startswith('linux'):
        # ismount cannot identify bind mounts on the same filesystem.
        with open('/proc/self/mountinfo', 'rb') as table:
            entries = table.read(1024 * 1024 + 1)
        require(len(entries) <= 1024 * 1024, 'mount_inventory_unavailable')
        for line in entries.splitlines():
            mount = re.sub(rb'\\([0-7]{3})', lambda match: bytes([int(match[1], 8)]), line.split()[4])
            if Path(os.fsdecode(mount)).is_relative_to(root):
                return 'mounted_worktree_path'
    device = root.lstat().st_dev
    for location, folders, files in os.walk(path, onerror=raise_walk_error):
        if os.lstat(location).st_dev != device or os.path.ismount(location):
            return 'mounted_worktree_path'
        if location != path and any(name.casefold() == '.git' for name in (*folders, *files)):
            return 'nested_git_checkout'
    return None


def checkout(path, common):
    git = GitReader(path, output_limit=8 * 1024 * 1024)
    require(Path(path).resolve(strict=True) == Path(path)
            and git.read('rev-parse', '--show-toplevel') == path
            and Path(git.read('rev-parse', '--path-format=absolute', '--git-common-dir')).resolve() == common,
            'worktree_identity_changed')
    admin = Path(git.read('rev-parse', '--absolute-git-dir')).resolve(strict=True)
    require(admin.parent == common / 'worktrees', 'worktree_identity_changed')
    return git, admin


def private_state(directory, create=False):
    if create:
        directory.mkdir(mode=0o700, exist_ok=True)
    if not os.path.lexists(directory):
        return False
    info = directory.lstat()
    require(stat.S_ISDIR(info.st_mode) and not info.st_mode & 0o077
            and info.st_uid == os.getuid(), 'private_worktree_state_required')
    return True


@contextmanager
def lock_state(directory):
    import fcntl

    descriptor = os.open(directory / 'lock', os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    with os.fdopen(descriptor, 'r+') as lock:
        info = os.fstat(lock.fileno())
        require(stat.S_ISREG(info.st_mode) and not info.st_mode & 0o077
                and info.st_uid == os.getuid(), 'private_worktree_state_required')
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise ProofError('worktree_operation_in_progress') from error
        yield


def verify_checkout(saved, path, common):
    linked, admin = checkout(str(path), common)
    require(saved.get('checkout') == identity(path) and saved.get('admin') == identity(admin)
            and saved.get('common') == identity(common)
            and linked.read('symbolic-ref', 'HEAD') == saved['branch']
            and linked.read('merge-base', '--is-ancestor', saved['start'], 'HEAD', ancestry=True),
            'worktree_identity_changed')
    return linked


def start(args, git, common, directory):
    path = absolute(args.path)
    require(path.parent.is_dir() and not Path(git.directory).is_relative_to(path)
            and not path.is_relative_to(common), 'invalid_worktree_path')
    require(not args.branch.startswith('-'), 'invalid_branch')
    disposable = set()
    for entry in args.disposable_ignored:
        relative = PurePosixPath(entry)
        require(not relative.is_absolute() and relative.parts and '..' not in relative.parts,
                'disposable_path_must_be_relative')
        disposable.add(str(relative))
    require(not disposable or args.cleanup_on_complete, 'cleanup_opt_in_required')
    git.read('check-ref-format', f'refs/heads/{args.branch}')
    verify_remote(git, args.remote, args.repo)
    target = target_branch(getattr(args, 'target_branch', 'main'))
    require(args.branch != target, 'isolated_delivery_branch_required')
    require(SHA.fullmatch(args.base), 'starting_base_mismatch')
    scope = {
        'schemaVersion': 1, 'run': args.run, 'branch': f'refs/heads/{args.branch}',
        'start': args.base, 'targetBranch': target, 'repo': args.repo, 'remote': args.remote,
        'workflow': args.workflow, 'optIn': args.cleanup_on_complete, 'disposableIgnored': sorted(disposable),
    }
    private_state(directory, create=True)
    with lock_state(directory):
        record = directory / f'{args.run}.json'
        result = {'run': args.run, 'path': str(path), 'base': args.base, 'branch': args.branch,
                  'cleanupOnComplete': args.cleanup_on_complete}
        if os.path.lexists(record):
            saved, _ = read_input(record)
            enrolled = saved.get('checkout')
            require(all(saved.get(key) == value for key, value in scope.items())
                    and isinstance(enrolled, list) and len(enrolled) == 3 and enrolled[0] == str(path),
                    'run_already_has_worktree')
            verify_checkout(saved, path, common)
            return {**result, 'resumed': True}
        require(git.read('rev-parse', '--verify', f'refs/remotes/{args.remote}/{target}^{{commit}}') == args.base,
                'starting_base_mismatch')
        require(not os.path.lexists(args.path), 'worktree_path_in_use')
        require(not any(path.is_relative_to(row['path']) or Path(row['path']).is_relative_to(path)
                        for row in inventory(git)[1:]), 'nested_worktree')
        GitReader(git.directory).read(
            'worktree', 'add', '--no-track', '-b', args.branch, '--', str(path), args.base, timeout=60,
        )
        _, admin = checkout(str(path), common)
        data = {**scope, 'checkout': identity(path), 'admin': identity(admin), 'common': identity(common)}
        with NamedTemporaryFile(mode='w', encoding='utf-8', dir=directory,
                                prefix='.record-', delete=False) as pending:
            try:
                json.dump(data, pending)
                pending.close()
                Path(pending.name).replace(record)
            finally:
                Path(pending.name).unlink(missing_ok=True)
        return {**result, 'resumed': False}


def tracked_files_visible(git):
    return not any(entry and (entry[0].islower() or entry.startswith('S '))
                   for entry in git.read('ls-files', '-v', '-z').split('\0'))


def inspect(common, row, paths, record=None):
    reason = []
    if not record:
        reason.append('no_creation_record')
    elif not record['optIn']:
        reason.append('cleanup_not_enabled')
    if row['locked'] or row['prunable'] or row['bare'] or not row['branch']:
        reason.append('locked_missing_bare_or_detached')
        return {'status': 'blocked', **row, 'reasons': reason}
    if any(path != row['path'] and Path(path).is_relative_to(row['path']) for path in paths):
        reason.append('nested_worktree')
    ignored = []
    retained = []
    try:
        candidate, admin = checkout(row['path'], common)
        if record and (identity(row['path']) != record['checkout']
                       or identity(admin) != record['admin'] or row['branch'] != record['branch']):
            reason.append('worktree_identity_or_branch_changed')
        if any(os.path.lexists(admin / name) for name in (
            'index.lock', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_START',
            'rebase-apply', 'rebase-merge', 'sequencer',
        )):
            reason.append('git_operation_in_progress')
        files = candidate.read('status', '--porcelain=v1', '-z', '--untracked-files=normal',
                               '--ignored=matching', '--ignore-submodules=none').split('\0')
        ignored = [file[3:] for file in files if file.startswith('!! ')]
        disposable = record['disposableIgnored'] if record else []
        retained = [entry for entry in ignored if entry.rstrip('/') not in disposable]
        if retained:
            reason.append('ignored_files')
        if any(file and not file.startswith('!! ') for file in files):
            reason.append('worktree_has_changes')
        if not reason and not tracked_files_visible(candidate):
            reason.append('tracked_file_inspection_incomplete')
    except (OSError, ProofError):
        reason.append('worktree_state_unavailable')
    return {'status': 'blocked' if reason else 'candidate', **row, 'reasons': reason,
            'ignored': ignored, 'retainedIgnored': retained}


def clone_claim(common):
    identity_string = f'{socket.gethostname()}:{common}'
    return 'clone-' + hashlib.sha256(identity_string.encode()).hexdigest()


def verify_closeout(args, git, common, record, head):
    require(args.complete and args.quiescent, 'completion_and_quiescence_required')
    verify_remote(git, record['remote'], record['repo'])
    operator = args.operator_run or args.run
    if record['workflow'] == 'intake':
        require(operator == args.run, 'intake_requires_creating_run')
        require(head == record['start'] and not args.accepted, 'intake_head_changed')
    else:
        require(args.accepted, 'accepted_delivery_packet_required')
        require(not absolute(args.accepted).is_relative_to(record['checkout'][0]),
                'acceptance_packet_must_be_outside_worktree')
        packet, _ = read_input(args.accepted)
        pr = packet.get('prNumber')
        require(type(pr) is int and 0 < pr <= 2**31 - 1
                and packet.get('repo') == record['repo']
                and packet.get('baseBranch') == record.get('targetBranch', 'main')
                and packet.get('acceptedHead') == head, 'accepted_delivery_mismatch')
        raw, _ = _run_gh([
            'pr', 'view', str(pr), '--repo', f"github.com/{record['repo']}", '--json',
            'number,url,state,headRefOid,headRefName,baseRefName,mergeCommit,mergedAt,isCrossRepository',
        ], 15, 65536)
        observed = json.loads(raw)
        require(isinstance(observed, dict) and observed.get('isCrossRepository') is False
                and f"refs/heads/{observed.get('headRefName')}" == record['branch'],
                'delivery_branch_mismatch')
        prove_observation(git.directory, record['remote'], observed, packet)
    delivery = 'delivery-' + hashlib.sha256(record['branch'][len('refs/heads/'):].encode()).hexdigest()
    claims = claims_snapshot(Client(), record['repo'])['claims']
    clone = clone_claim(common)
    expires = None
    if args.apply:
        token = os.environ.get('UMPIRE_CLEANUP_CLONE_TOKEN')
        guard = next((claim for claim in claims if claim['resource'] == clone), None)
        require(guard and token and guard['token'] == token and guard['run'] == operator
                and guard['state'] == 'active',
                'live_clone_claim_required')
        expires = datetime.fromisoformat(guard['expires_at'].replace('Z', '+00:00'))
        require(expires > datetime.now(timezone.utc) + timedelta(seconds=90), 'clone_claim_expires_soon')
        claims = [claim for claim in claims if claim['resource'] != clone]
    else:
        require(not any(claim['resource'] == clone and claim['state'] == 'active'
                        for claim in claims), 'active_or_expired_clone_claim')
    relevant = [claim for claim in claims if claim['run'] in (args.run, operator)
                or claim['resource'] == delivery]
    require(all(claim['state'] == 'released' for claim in relevant), 'active_or_expired_claim')
    require(any(claim['run'] == operator and claim['resource'] != clone and
                (record['workflow'] == 'intake' or claim['resource'] == delivery)
                for claim in relevant), 'claim_release_unverified')
    return expires


def close(args, git, common, directory, records):
    record = records.get(args.run)
    require(record and record['common'] == identity(common), 'no_creation_record')
    path = record['checkout'][0]
    require(not Path.cwd().resolve().is_relative_to(path), 'leave_worktree_before_closeout')
    guard = lock_state(directory) if args.apply else nullcontext()
    with guard:
        rows = {row['path']: row for row in inventory(GitReader(git.directory))[1:]}
        row = rows.get(path)
        if not row and not os.path.lexists(path):
            return {'status': 'already_absent', 'path': path}
        require(row, 'worktree_registration_missing')
        result = inspect(common, row, rows, record)
        if result['status'] == 'blocked':
            return result
        try:
            expires = verify_closeout(args, git, common, record, row['head'])
        except (ProofError, SnapshotError, ValueError) as error:
            result['status'] = 'blocked'
            result['reasons'].append(str(error) if isinstance(error, (ProofError, SnapshotError))
                                     else 'delivery_observation_invalid')
            return result
        if args.apply:
            git = GitReader(git.directory)
            fresh_rows = {entry['path']: entry for entry in inventory(git)[1:]}
            fresh = fresh_rows.get(path)
            require(fresh == row, 'worktree_changed_before_removal')
            result = inspect(common, fresh, fresh_rows, record)
            if result['status'] == 'blocked':
                return result
        blocker = filesystem_blocker(path)
        if blocker:
            result['status'] = 'blocked'
            result['reasons'].append(blocker)
            return result
        if args.apply:
            require(expires > datetime.now(timezone.utc) + timedelta(seconds=70), 'clone_claim_expires_soon')
            try:
                GitReader(git.directory).read('worktree', 'remove', '--', path, timeout=60)
            except ProofError:
                # Git can remove registration before a filesystem failure is reported.
                pass
            listed = any(entry['path'] == path for entry in inventory(GitReader(git.directory)))
            require(not listed and not os.path.lexists(path), 'removal_unconfirmed')
            result['status'] = 'removed'
        else:
            result['status'] = 'eligible'
        return result


def run(args):
    if args.action == 'name':
        return ticket_name(args)
    require(os.name == 'posix', 'worktree_cleanup_requires_posix')
    root = absolute(args.root)
    git = GitReader(str(root))
    rows = inventory(git)
    require(rows[0]['path'] == str(root) and not rows[0]['bare'], 'primary_checkout_required')
    common = Path(git.read('rev-parse', '--path-format=absolute', '--git-common-dir')).resolve(strict=True)
    directory = common / 'umpire-worktrees'
    if getattr(args, 'run', None) is not None:
        require(RUN_ID.fullmatch(args.run), 'invalid_run_id')
    if args.action == 'start':
        return start(args, git, common, directory)
    records = {}
    if private_state(directory):
        entries = directory.glob('*.json') if not args.run else [directory / f'{args.run}.json']
        for file in entries:
            if not os.path.lexists(file):
                continue
            data, _ = read_input(file)
            require(data.get('schemaVersion') == 1 and data.get('run') == file.stem
                    and type(data.get('optIn')) is bool and data.get('workflow') in ('intake', 'delivery')
                    and isinstance(data.get('disposableIgnored'), list), 'invalid_creation_record')
            records[file.stem] = data
    if args.action == 'check':
        saved = records.get(args.run)
        require(saved and saved['workflow'] == 'delivery', 'recorded_delivery_required')
        path = absolute(args.path)
        linked = verify_checkout(saved, path, common)
        verify_remote(linked, saved['remote'], saved['repo'])
        return {'branch': saved['branch'].removeprefix('refs/heads/'), 'repo': saved['repo'],
                'targetBranch': saved.get('targetBranch', 'main'), 'head': linked.read('rev-parse', 'HEAD'),
                'clean': not linked.read('status', '--porcelain=v1', '-z', '--untracked-files=normal',
                                         '--ignore-submodules=none') and tracked_files_visible(linked)}
    if args.run is not None:
        require(not args.path and not (args.apply and args.dry_run), 'invalid_cleanup_selection')
        require(args.operator_run is None or RUN_ID.fullmatch(args.operator_run), 'invalid_run_id')
        return close(args, git, common, directory, records)
    require(not (args.apply or args.complete or args.quiescent or args.accepted or args.operator_run),
            'run_required_for_closeout')
    paths = {str(absolute(path)) for path in args.path}
    require(paths <= {row['path'] for row in rows[1:]}, 'unknown_linked_worktree')
    by_path = {record['checkout'][0]: record for record in records.values() if record['common'] == identity(common)}
    results = []
    for row in rows[1:]:
        if not paths or row['path'] in paths:
            item = inspect(common, row, (entry['path'] for entry in rows[1:]), by_path.get(row['path']))
            if item['status'] == 'candidate':
                item['status'] = 'blocked'
                item['reasons'] = ['run_closeout_required']
            results.append(item)
    return {'dryRun': True, 'worktrees': results}


def main():
    parser = Parser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True, parser_class=Parser)
    naming = commands.add_parser('name')
    naming.add_argument('--ticket', required=True)
    naming.add_argument('--type', choices=['feat', 'fix', 'chore', 'docs', 'refactor', 'test', 'hotfix'], required=True)
    naming.add_argument('--description', required=True)
    create = commands.add_parser('start')
    for field in ('root', 'run', 'path', 'branch', 'repo', 'remote', 'base'):
        create.add_argument('--' + field, required=True)
    create.add_argument('--target-branch', default='main')
    create.add_argument('--workflow', choices=['intake', 'delivery'], required=True)
    create.add_argument('--cleanup-on-complete', action='store_true')
    create.add_argument('--disposable-ignored', action='append', default=[])
    check = commands.add_parser('check')
    for field in ('root', 'run', 'path'):
        check.add_argument('--' + field, required=True)
    cleanup = commands.add_parser('cleanup')
    cleanup.add_argument('--root', required=True)
    cleanup.add_argument('--run')
    cleanup.add_argument('--operator-run')
    cleanup.add_argument('--path', action='append', default=[])
    cleanup.add_argument('--accepted')
    for flag in ('dry-run', 'complete', 'quiescent', 'apply'):
        cleanup.add_argument('--' + flag, action='store_true')
    try:
        print(json.dumps(run(parser.parse_args()), indent=2))
    except (ProofError, SnapshotError) as error:
        print(json.dumps({'status': 'blocked', 'reasons': [str(error)]}))
    except (OSError, ValueError, TypeError, KeyError):
        print(json.dumps({'status': 'blocked', 'reasons': ['worktree_state_unavailable']}))


if __name__ == '__main__':
    main()
