#!/usr/bin/env python3
"""Prove a delivery tree from an accepted packet and saved or live GitHub facts."""

import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import threading
import time


INPUT_LIMIT = 64 * 1024
OUTPUT_LIMIT = 64 * 1024
PROCESS_SECONDS = 5
PROOF_SECONDS = 60
SHA = re.compile(r'[0-9a-f]{40}')
REPO = re.compile(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9][A-Za-z0-9._-]{0,99}')
NOTICE = ('Offline Git facts only; saved-input freshness, HITL acceptance, claims, merge authorization '
          'and issue/project completion are not established.')
LIVE_NOTICE = ('Live GitHub observations and Git tree facts only. Git objects may be downloaded locally. '
               'HITL acceptance, claims, merge authorization and issue/project completion are separate gates.')
POLICY_PENDING = ('policy_check_pending', 'missing_policy_check')


class ProofError(Exception):
    """Public-safe code without Git diagnostics, credentials or local paths."""


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise ProofError('invalid_arguments')


def require(condition, code):
    if not condition:
        raise ProofError(code)


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'ambiguous_json')
        result[key] = value
    return result


def read_input(path):
    require(Path(path).is_absolute(), 'absolute_input_required')
    try:
        require(stat.S_ISREG(Path(path).stat().st_mode), 'invalid_input_file')
        with open(path, 'rb') as stream:
            data = stream.read(INPUT_LIMIT + 1)
        require(len(data) <= INPUT_LIMIT, 'input_limit')
        value = json.loads(data.decode('utf-8'), object_pairs_hook=unique_object)
    except (OSError, UnicodeError, ValueError, RecursionError) as error:
        raise ProofError('invalid_input') from error
    require(isinstance(value, dict), 'invalid_input')
    return value, hashlib.sha256(data).hexdigest()


class GitReader:
    def __init__(self, directory, *, output_limit=OUTPUT_LIMIT):
        require(Path(directory).is_absolute(), 'absolute_repository_required')
        self.directory = directory
        self.output_limit = output_limit
        self.deadline = time.monotonic() + PROOF_SECONDS
        self.environment = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        self.environment.update({
            'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': os.devnull,
            'GIT_OPTIONAL_LOCKS': '0', 'GIT_NO_REPLACE_OBJECTS': '1',
            'GIT_NO_LAZY_FETCH': '1', 'GIT_ALLOW_PROTOCOL': '', 'GIT_TERMINAL_PROMPT': '0'
        })

    def read(self, *args, ancestry=False, timeout=PROCESS_SECONDS, fetch=False):
        remaining = min(timeout, self.deadline - time.monotonic())
        require(remaining > 0, 'proof_timeout')
        environment = self.environment if not fetch else {**self.environment, 'GIT_ALLOW_PROTOCOL': 'https:ssh'}
        process_group = fetch and os.name == 'posix'
        try:
            process = subprocess.Popen(
                ['git', '-c', 'core.fsmonitor=false', '-c', f'core.hooksPath={os.devnull}', *args],
                cwd=self.directory, env=environment, stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, shell=False, bufsize=0,
                start_new_session=process_group
            )
        except OSError as error:
            raise ProofError('git_unavailable') from error
        chunks, failures = [], []
        size = 0
        lock = threading.Lock()

        def stop():
            try:
                if process_group:
                    os.killpg(process.pid, signal.SIGKILL)
                else:
                    process.kill()
            except ProcessLookupError:
                pass

        def drain(stream, keep):
            nonlocal size
            try:
                while True:
                    chunk = stream.read(8192)
                    if not chunk:
                        return
                    with lock:
                        size += len(chunk)
                        if size > self.output_limit:
                            failures.append('git_output_limit')
                            stop()
                            return
                        if keep:
                            chunks.append(chunk)
            except (OSError, ValueError):
                failures.append('git_pipe_failure')

        readers = [threading.Thread(target=drain, args=(stream, keep), daemon=True)
                   for stream, keep in ((process.stdout, True), (process.stderr, False))]
        try:
            for reader in readers:
                reader.start()
            try:
                code = process.wait(timeout=remaining)
            except subprocess.TimeoutExpired as error:
                raise ProofError('git_timeout') from error
            for reader in readers:
                reader.join(timeout=1)
            require(not any(reader.is_alive() for reader in readers), 'git_pipe_timeout')
            require(not failures, failures[0] if failures else 'git_pipe_failure')
            require(code == 0 or (ancestry and code == 1), 'git_read_failed')
            if ancestry:
                return code == 0
            return b''.join(chunks).decode('utf-8').strip()
        except (OSError, UnicodeError) as error:
            raise ProofError('git_read_failed') from error
        finally:
            if process_group or process.poll() is None:
                stop()
            if process.poll() is None:
                process.wait(timeout=5)
            for stream in (process.stdout, process.stderr):
                stream.close()
            for reader in readers:
                reader.join(timeout=1)


def verify_check_results(observation, names):
    rows = observation.get('statusCheckRollup')
    require(isinstance(rows, list) and all(isinstance(row, dict) for row in rows), 'missing_policy_checks')
    waiting = None
    for name in names:
        require(isinstance(name, str) and 0 < len(name) <= 200, 'invalid_policy_check')
        matches = [row for row in rows if row.get('name', row.get('context')) == name]
        if not matches:
            waiting = waiting or 'missing_policy_check'
            continue
        require(len(matches) == 1, 'ambiguous_policy_check')
        row = matches[0]
        pending = ((row.get('__typename') == 'CheckRun'
                    and row.get('status') in ('QUEUED', 'REQUESTED', 'WAITING', 'PENDING', 'IN_PROGRESS')) or
                   (row.get('__typename') == 'StatusContext' and row.get('state') in ('EXPECTED', 'PENDING')))
        if pending:
            waiting = waiting or 'policy_check_pending'
            continue
        passed = ((row.get('__typename') == 'CheckRun' and row.get('status') == 'COMPLETED'
                   and row.get('conclusion') == 'SUCCESS') or
                  (row.get('__typename') == 'StatusContext' and row.get('state') == 'SUCCESS'))
        require(passed, 'policy_check_not_passed')
    if waiting:
        raise ProofError(waiting)


def prove_delivery(repo_dir, remote, pr_json, accepted, *, preflight=False, policy_checks=()):
    packet, packet_hash = read_input(accepted)
    observation, observation_hash = read_input(pr_json)
    proof = prove_observation(repo_dir, remote, observation, packet, preflight=preflight)
    return policy_proof(proof, observation, policy_checks, packet_hash, observation_hash)


def policy_proof(proof, observation, policy_checks, packet_hash, observation_hash):
    if policy_checks:
        require(proof.get('preflightTargetVerified'), 'policy_requires_open_preflight')
        verify_check_results(observation, policy_checks)
        require(observation.get('isDraft') is False and observation.get('mergeStateStatus') == 'CLEAN'
                and 'reviewDecision' in observation and observation['reviewDecision'] in ('', None, 'APPROVED'),
                'github_merge_requirements_pending')
        proof['passedPolicyChecks'] = list(policy_checks)
    return {**proof, 'inputSha256': {'accepted': packet_hash, 'pullRequest': observation_hash}}


def verify_remote(git, remote, repo):
    require(isinstance(repo, str) and REPO.fullmatch(repo), 'invalid_repository')
    require(isinstance(remote, str) and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,63}', remote),
            'invalid_remote')
    fetch = git.read('remote', 'get-url', '--all', remote).splitlines()
    push = git.read('remote', 'get-url', '--push', '--all', remote).splitlines()
    require(len(fetch) == 1 and fetch == push, 'ambiguous_remote')
    require(fetch[0] in (f'https://github.com/{repo}', f'https://github.com/{repo}.git',
                         f'git@github.com:{repo}', f'git@github.com:{repo}.git',
                         f'ssh://git@github.com/{repo}', f'ssh://git@github.com/{repo}.git'),
            'remote_identity_mismatch')
    return fetch[0]


def target_branch(value):
    require(isinstance(value, str) and len(value) <= 200 and value != 'HEAD'
            and not value.startswith('refs/') and not value.endswith('.') and '..' not in value
            and all(re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]*', part)
                    and not part.endswith('.lock') for part in value.split('/')), 'invalid_target_branch')
    return value


def validate_packet(packet):
    required = {'schemaVersion', 'repo', 'prNumber', 'baseBranch', 'acceptedHead',
                'acceptedBase', 'acceptedTree'}
    require(set(packet) == required and type(packet['schemaVersion']) is int
            and packet['schemaVersion'] == 1, 'invalid_packet')
    require(isinstance(packet['repo'], str) and REPO.fullmatch(packet['repo']), 'invalid_repository')
    require(type(packet['prNumber']) is int and 0 < packet['prNumber'] <= 2**31 - 1, 'invalid_pr_number')
    target_branch(packet['baseBranch'])
    for field in ('acceptedHead', 'acceptedBase', 'acceptedTree'):
        require(isinstance(packet[field], str) and SHA.fullmatch(packet[field]), 'invalid_sha')


def observation_target(observation, packet, preflight):
    target = packet['baseBranch']
    expected_url = f"https://github.com/{packet['repo']}/pull/{packet['prNumber']}"
    require(type(observation.get('number')) is int and observation['number'] == packet['prNumber']
            and observation.get('url') == expected_url, 'pr_identity_mismatch')
    open_target = preflight and observation.get('state') == 'OPEN'
    require((open_target or observation.get('state') == 'MERGED') and observation.get('baseRefName') == target,
            'not_merged_to_main')
    require(observation.get('headRefOid') == packet['acceptedHead'], 'accepted_head_mismatch')
    return open_target


def prove_observation(repo_dir, remote, observation, packet, *, preflight=False):
    validate_packet(packet)
    target = packet['baseBranch']
    open_target = observation_target(observation, packet, preflight)
    git = GitReader(repo_dir)
    verify_remote(git, remote, packet['repo'])
    main = git.read('rev-parse', '--verify', f'refs/remotes/{remote}/{target}^{{commit}}')
    require(SHA.fullmatch(main), 'invalid_fetched_main')
    return prove_tree(git, observation, packet, main, open_target)


def prove_tree(git, observation, packet, main, open_target):
    target = packet['baseBranch']
    head, base, tree = (packet['acceptedHead'], packet['acceptedBase'], packet['acceptedTree'])
    require(git.read('cat-file', '-t', head) == 'commit'
            and git.read('cat-file', '-t', base) == 'commit', 'invalid_commit_object')
    require(git.read('rev-parse', '--verify', f'{head}^{{tree}}') == tree, 'accepted_tree_mismatch')
    require(git.read('merge-base', '--is-ancestor', base, head, ancestry=True), 'accepted_base_mismatch')
    if open_target:
        require(observation.get('baseRefOid') == base and main == base, 'accepted_base_changed')
        return {'schemaVersion': 1, 'readOnly': True, 'preflightTargetVerified': True,
                'acceptedPacket': packet, **({'observedFetchedMain': main} if target == 'main' else {}), 'observedFetchedTarget': main,
                'notice': NOTICE}
    merge = observation.get('mergeCommit')
    require(isinstance(merge, dict) and isinstance(merge.get('oid'), str)
            and SHA.fullmatch(merge['oid']), 'invalid_merge_commit')
    require(isinstance(observation.get('mergedAt'), str)
            and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', observation['mergedAt']),
            'invalid_merge_time')
    try:
        datetime.strptime(observation['mergedAt'], '%Y-%m-%dT%H:%M:%SZ')
    except ValueError as error:
        raise ProofError('invalid_merge_time') from error
    merged = merge['oid']
    if merged != main:
        require(git.read('cat-file', '-t', merged) == 'commit', 'invalid_commit_object')
    require(git.read('merge-base', '--is-ancestor', base, merged, ancestry=True), 'merged_base_mismatch')
    if merged != main:
        require(git.read('merge-base', '--is-ancestor', merged, main, ancestry=True), 'merge_not_on_fetched_main')
    require(git.read('rev-parse', '--verify', f'{merged}^{{tree}}') == tree, 'merged_tree_mismatch')
    saved = {key: observation[key] for key in ('number', 'url', 'state', 'headRefOid', 'baseRefName', 'mergedAt')}
    saved['mergeCommit'] = {'oid': merged}
    return {'schemaVersion': 1, 'readOnly': True, 'deliveryTreeVerified': True, 'acceptedPacket': packet,
            'savedPullRequest': saved, **({'observedFetchedMain': main} if target == 'main' else {}), 'observedFetchedTarget': main, 'notice': NOTICE}


def github_observation(*args, timeout=25):
    from gh_snapshot import SnapshotError, _run_gh

    try:
        output, _ = _run_gh(list(args), timeout, 1024 * 1024)
        observation = json.loads(output, object_pairs_hook=unique_object)
    except SnapshotError as error:
        raise ProofError('github_observation_failed') from error
    require(isinstance(observation, dict), 'invalid_github_observation')
    return observation, hashlib.sha256(output).hexdigest()


def prove_live_delivery(repo_dir, remote, accepted, *, preflight=False, policy_checks=()):
    packet, packet_hash = read_input(accepted)
    validate_packet(packet)
    repo, number, branch = packet['repo'], packet['prNumber'], packet['baseBranch']
    git = GitReader(repo_dir)
    endpoint = verify_remote(git, remote, repo)
    fields = 'number,url,state,headRefOid,baseRefName,baseRefOid,mergeCommit,mergedAt'
    if preflight:
        fields += ',isDraft,reviewDecision,mergeStateStatus,statusCheckRollup'
    observation, observation_hash = github_observation(
        'pr', 'view', str(number), '--repo', f'github.com/{repo}', '--json', fields)
    open_target = observation_target(observation, packet, preflight)
    if policy_checks:
        rollup = observation.get('statusCheckRollup')
        # gh can reselect the latest commit when fetching additional check pages.
        require(isinstance(rollup, list) and len(rollup) < 100, 'unbounded_policy_check_rollup')
    observation_ref, ref_hash = github_observation(
        'api', '--method', 'GET', '--hostname', 'github.com', f'repos/{repo}/git/ref/heads/{branch}')
    target_object = observation_ref.get('object')
    require(observation_ref.get('ref') == f'refs/heads/{branch}' and isinstance(target_object, dict)
            and target_object.get('type') == 'commit', 'invalid_target_observation')
    tip = target_object.get('sha')
    require(isinstance(tip, str) and SHA.fullmatch(tip), 'invalid_target_observation')
    if open_target:
        require(tip == observation.get('baseRefOid') == packet['acceptedBase'], 'accepted_base_changed')
    # The checkout can be stale. Fetch only the observed object without updating local refs.
    fetched = False
    try:
        git.read('cat-file', '-e', tip)
    except ProofError as error:
        if str(error) != 'git_read_failed':
            raise
        require(git.read('ls-remote', '--get-url', endpoint) == endpoint, 'remote_identity_mismatch')
        git.read('-c', 'credential.https://github.com.helper=', '-c',
                 'credential.https://github.com.helper=!gh auth git-credential', 'fetch', '--no-tags',
                 '--no-prune', '--no-prune-tags', '--no-recurse-submodules', '--no-auto-maintenance',
                 '--no-write-commit-graph', '--no-write-fetch-head', '--refmap=', endpoint, tip,
                 fetch=True, timeout=25)
        fetched = True
    require(git.read('cat-file', '-t', tip) == 'commit', 'invalid_fetched_main')
    proof = prove_tree(git, observation, packet, tip, open_target)
    result = policy_proof(proof, observation, policy_checks, packet_hash, observation_hash)
    result['inputSha256']['targetRef'] = ref_hash
    return {**result, 'notice': LIVE_NOTICE, 'fetchedTargetObject': fetched,
            'livePullRequest': observation, 'liveTargetRef': observation_ref}


def wait_for_preflight(repo_dir, remote, accepted, policy_checks, seconds):
    packet, packet_hash = read_input(accepted)
    validate_packet(packet)
    try:
        proof = prove_live_delivery(repo_dir, remote, accepted, preflight=True, policy_checks=policy_checks)
        require(proof['inputSha256']['accepted'] == packet_hash, 'accepted_packet_changed')
        return proof
    except ProofError as error:
        if str(error) not in POLICY_PENDING:
            raise
        waiting = str(error)
    started = time.monotonic()
    deadline = started + seconds
    while True:
        remaining = deadline - time.monotonic()
        require(remaining > 0, waiting)
        time.sleep(min(15, remaining))
        remaining = deadline - time.monotonic()
        observation, _ = github_observation(
            'pr', 'view', str(packet['prNumber']), '--repo', f"github.com/{packet['repo']}",
            '--json', 'number,url,state,headRefOid,baseRefName,baseRefOid,statusCheckRollup',
            timeout=min(25, max(1, remaining)))
        require(observation_target(observation, packet, True), 'policy_requires_open_preflight')
        require(observation.get('baseRefOid') == packet['acceptedBase'], 'accepted_base_changed')
        rows = observation.get('statusCheckRollup')
        require(isinstance(rows, list) and len(rows) < 100, 'unbounded_policy_check_rollup')
        try:
            verify_check_results(observation, policy_checks)
        except ProofError as error:
            if str(error) not in POLICY_PENDING:
                raise
            waiting = str(error)
        else:
            break
    waited = round(time.monotonic() - started, 3)
    require(read_input(accepted)[1] == packet_hash, 'accepted_packet_changed')
    proof = prove_live_delivery(repo_dir, remote, accepted, preflight=True, policy_checks=policy_checks)
    require(proof['inputSha256']['accepted'] == packet_hash, 'accepted_packet_changed')
    return {**proof, 'ciWaitSeconds': waited}


def main(argv=None):
    parser = Parser(description=__doc__)
    for name in ('repo-dir', 'remote', 'accepted'):
        parser.add_argument('--' + name, required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--pr-json', help='Read a saved PR snapshot and the local target ref.')
    source.add_argument('--live', action='store_true', help='Read the exact PR and target ref from GitHub.')
    parser.add_argument('--preflight', action='store_true', help='Also accept an exact open PR snapshot.')
    parser.add_argument('--policy-check', action='append', default=[], help='Require this protected delivery policy check to have passed on the accepted PR. Repeat for each required check.')
    parser.add_argument('--wait-seconds', type=int, help='Bound one live preflight CI watcher to 1–900 seconds.')
    try:
        args = parser.parse_args(argv)
        require(not args.policy_check or args.preflight, 'policy_requires_open_preflight')
        options = {'preflight': args.preflight, 'policy_checks': args.policy_check}
        if args.wait_seconds is not None:
            require(args.live and args.preflight and args.policy_check and 1 <= args.wait_seconds <= 900,
                    'invalid_wait_options')
            result = wait_for_preflight(args.repo_dir, args.remote, args.accepted, args.policy_check, args.wait_seconds)
        elif args.live:
            result = prove_live_delivery(args.repo_dir, args.remote, args.accepted, **options)
        else:
            result = prove_delivery(args.repo_dir, args.remote, args.pr_json, args.accepted, **options)
        print(json.dumps(result, sort_keys=True))
        return 0
    except ProofError as error:
        print(json.dumps({'error': str(error), 'deliveryTreeVerified': False, 'readOnly': True}), file=sys.stderr)
        return 1
    except (OSError, ValueError, RecursionError, subprocess.SubprocessError):
        print(json.dumps({'error': 'delivery_proof_failed', 'deliveryTreeVerified': False, 'readOnly': True}),
              file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
