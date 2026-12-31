#!/usr/bin/env python3
"""Exercise production claim batching with 300 logical starts against disposable Git remotes."""

from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
from statistics import median
import subprocess
import sys
from tempfile import TemporaryDirectory
import time


CLAIM = Path(__file__).with_name('claim.mjs').resolve()
GIT = shutil.which('git')


def command(cwd, *args, check=True, extra=None):
    env = {**os.environ, 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': os.devnull, **(extra or {})}
    result = subprocess.run(args, cwd=cwd, env=env, capture_output=True, text=True, timeout=60)
    if check and result.returncode:
        raise AssertionError(result.stderr)
    return result


def git(cwd, *args):
    return command(cwd, GIT, *args).stdout.strip()


def clone(root, remote, name):
    path = root / name
    git(root, 'clone', '--quiet', str(remote), str(path))
    git(path, 'config', 'user.name', 'Umpire Pilot')
    git(path, 'config', 'user.email', 'pilot@example.invalid')
    return path


def remote(root, name):
    path = root / name
    git(root, 'init', '--bare', '--initial-branch=main', str(path))
    seed = clone(root, path, name + '-seed')
    git(seed, 'commit', '--allow-empty', '-m', 'Seed main')
    git(seed, 'push', 'origin', 'main')
    git(path, 'config', 'receive.hideRefs', 'refs/heads/umpire/claims')
    head = command(seed, sys.executable, '-B', '-c',
                   'import sys; sys.path.insert(0,sys.argv[1]); from migrate_claims import marker; '
                   'print(marker("fixture/pilot", 1))', str(CLAIM.parent)).stdout.strip()
    git(seed, 'push', 'origin', head + ':refs/notes/umpire/storage')
    return path


def batch(root, checkout, label, action, run, project, claims, extra=None, check=True):
    request, receipt = root / (label + '.json'), root / (label + '-receipt.json')
    request.write_text(json.dumps({'action': action, 'run': run, 'project': project,
                                   'claims': [{'resource': key, 'expect': token} for key, token in claims]}))
    result = command(checkout, 'bun', '--no-env-file', str(CLAIM), 'batch', '--remote', 'origin',
                     '--request', str(request), '--receipt', str(receipt), check=check, extra=extra)
    return result, receipt


def readback(checkout, receipt, extra=None):
    return command(checkout, 'bun', '--no-env-file', str(CLAIM), 'batch-readback', '--remote', 'origin',
                   '--receipt', str(receipt), check=False, extra=extra)


def worker(root, checkout, indices):
    results = []
    for index in indices:
        ticket = 1 if index < 120 else index + 1
        branch = f'gh-{ticket}-feat-pilot-{index}'
        run = f'run-{index}'
        claims = [('issue-' + str(ticket), None), (f'area-{index}', None),
                  ('delivery-' + hashlib.sha256(branch.encode()).hexdigest(), None)]
        start = time.perf_counter()
        result, receipt = batch(root, checkout, run, 'acquire', run, f'owner/{index % 2 + 1}', claims, check=False)
        elapsed = time.perf_counter() - start
        if result.returncode:
            if ticket != 1 or result.returncode != 1 or json.loads(result.stderr)['error'] not in (
                'Claim occupied, even if expired; coordinate release or explicit recovery',
                'git push failed; outcome may be uncertain, read back before retrying',
            ):
                state = 'no receipt'
                if receipt.is_file():
                    state = 'unconfirmed' if readback(checkout, receipt).returncode else 'confirmed'
                raise AssertionError(f'Worker {checkout.name}, task {ticket}, {run}, acquisition {elapsed:.3f}s, '
                                     f'batch readback {state}: {result.stderr}')
            results.append((ticket, False, elapsed))
            continue
        path = root / branch
        git(checkout, 'worktree', 'add', '-b', branch, str(path), 'origin/main')
        git(path, 'push', 'origin', f'HEAD:refs/heads/{branch}')
        results.append((ticket, True, elapsed))
    return results


def claim_refs(path):
    assert not git(path, 'for-each-ref', '--format=%(refname)', 'refs/heads/umpire/claims')
    return git(path, 'for-each-ref', '--format=%(refname)', 'refs/notes/umpire/claims').splitlines()


def fault_controls(root, checkout):
    shim = root / 'shim'
    shim.mkdir()
    wrapper = shim / 'git'
    wrapper.write_text(f"""#!{sys.executable}
import os,subprocess,sys
from pathlib import Path
operation=sys.argv[1]
with Path(os.environ['UMPIRE_PILOT_CALLS']).open('a') as log:
 log.write(operation+'\\n')
fault=os.environ.get('UMPIRE_PILOT_FAULT')
if operation=='push' and fault=='before':
 sys.exit(75)
status=subprocess.call([{GIT!r},*sys.argv[1:]])
sys.exit(75 if operation=='push' and fault=='after' and status==0 else status)
""")
    wrapper.chmod(0o700)
    calls = root / 'network-calls'
    transport = {'PATH': str(shim) + os.pathsep + os.environ['PATH'], 'UMPIRE_PILOT_CALLS': str(calls)}
    resources = [('issue-900', None), ('delivery-pilot', None), ('area-pilot', None)]
    for failure in ('before', 'after'):
        result, receipt = batch(root, checkout, failure, 'acquire', 'run-fault', 'owner/1', resources,
                                {**transport, 'UMPIRE_PILOT_FAULT': failure}, check=False)
        assert result.returncode and receipt.is_file()
        result = readback(checkout, receipt, transport)
        assert bool(result.returncode) == (failure == 'before'), result.stderr
    tokens = [(row['resource'], row['token']) for row in json.loads(result.stdout)['claims']]
    network = {'ls-remote', 'fetch', 'push'}
    samples = {}
    for mode in ('atomic', 'scalar'):
        calls.write_text('')
        for cycle in range(12):
            if mode == 'atomic':
                result, _ = batch(root, checkout, f'{mode}-{cycle}', 'renew', 'run-fault', 'owner/1',
                                  tokens, transport)
                tokens = [(row['resource'], row['token']) for row in json.loads(result.stdout)['claims']]
            else:
                renewed = []
                for resource, token in tokens:
                    result = command(checkout, 'bun', '--no-env-file', str(CLAIM), 'renew', '--remote', 'origin',
                                     '--run', 'run-fault', '--resource', resource, '--expect', token, extra=transport)
                    renewed.append((resource, json.loads(result.stdout)['token']))
                tokens = renewed
        exchanges = [line for line in calls.read_text().splitlines() if line in network]
        assert exchanges == ['ls-remote', 'push', 'ls-remote'] * (12 if mode == 'atomic' else 36), exchanges
        samples[mode] = len(exchanges)
    return samples


def short_locks(root):
    repo = remote(root, 'locks.git')
    checkout = clone(root, repo, 'client')
    before = git(repo, 'rev-parse', 'main')
    _, owner = batch(root, checkout, 'owner', 'acquire', 'run-lock', 'owner/1',
                     [('delivery-pilot', None), ('area-pilot', None)])
    keys = ('clone-pilot', 'target-pilot')
    selection = [arg for key in keys for arg in ('--resource', key)]
    trace = root / 'trace.jsonl'

    def read(action, *args):
        result = command(checkout, 'bun', '--no-env-file', str(CLAIM), action, '--remote', 'origin',
                         *args, extra={'GIT_TRACE2_EVENT': str(trace)})
        return json.loads(result.stdout)

    samples = {'separate': [], 'combined': []}
    for pair in range(11):
        for mode in (list(samples) if pair % 2 == 0 else list(reversed(samples))):
            trace.write_text('')
            started = time.perf_counter()
            extra = selection if mode == 'combined' else []
            verified = read('batch-readback', '--receipt', str(owner), *extra)
            assert not verified['leaseGap'] and all(not row['expired'] for row in verified['claims'])
            prior = verified['observed'] if extra else read('batch-status', *selection)
            expected = [(key, prior.get(key, {}).get('token')) for key in keys]
            label = f'{mode}-{pair}'
            result, _ = batch(root, checkout, label, 'acquire', 'run-lock', 'owner/1', expected)
            active = json.loads(result.stdout)['claims']
            assert [row['resource'] for row in active] == list(keys)
            result, _ = batch(root, checkout, label + '-release', 'release', 'run-lock', 'owner/1',
                              [(row['resource'], row['token']) for row in active])
            assert all(row['state'] == 'released' for row in json.loads(result.stdout)['claims'])
            elapsed = (time.perf_counter() - started) * 1000
            events = [json.loads(line) for line in trace.read_text().splitlines()]
            reads = sum(row.get('event') == 'cmd_name' and row.get('name') == 'ls-remote' for row in events)
            assert reads == (1 if extra else 2), reads
            if pair:
                samples[mode].append(elapsed)
    assert git(repo, 'rev-parse', 'main') == before
    return {'provider': 'disposable bare Git remote', 'pairs': len(samples['combined']),
            'medianCycleMs': {k: round(median(v), 2) for k, v in samples.items()},
            'readsBeforeAcquire': {'separate': 2, 'combined': 1}}


def pilot(root):
    repos = [remote(root, name) for name in ('repo-a.git', 'repo-b.git')]
    clients = [clone(root, repos[0 if index < 8 else 1], f'worker-{index}') for index in range(12)]
    work = [[] for _ in clients]
    for index in range(300):
        group = (0, 8) if index < 210 else (8, 4)
        work[group[0] + index % group[1]].append(index)
    before = [git(repo, 'rev-parse', 'main') for repo in repos]
    with ThreadPoolExecutor(max_workers=len(clients)) as pool:
        futures = [pool.submit(worker, root, client, indices) for client, indices in zip(clients, work)]
        results = [row for future in futures for row in future.result()]
    winners = [ticket for ticket, owned, _ in results if owned]
    assert len(winners) == len(set(winners)) == 181 and winners.count(1) == 1
    branches = [len(git(repo, 'for-each-ref', '--format=%(refname)', 'refs/heads/gh-*').splitlines())
                for repo in repos]
    assert branches == [91, 90], branches
    assert [len(claim_refs(repo)) for repo in repos] == [91 * 3, 90 * 3]
    assert [git(repo, 'rev-parse', 'main') for repo in repos] == before
    def p95(owned=None):
        samples = sorted(elapsed for _, won, elapsed in results if owned is None or won == owned)
        return round(samples[math.ceil(0.95 * len(samples)) - 1] * 1000)

    return {'actual': 'concurrent delivery verified', 'logicalStarts': len(results),
            'workerSlots': len(clients), 'contendersForOneTask': 120, 'hotTaskOwners': winners.count(1),
            'branchesPerStartedTask': 1, 'publishedGitBranches': sum(branches),
            'claimAcquisitionP95Ms': p95(),
            'successfulClaimP95Ms': p95(True), 'rejectedClaimP95Ms': p95(False),
            'gitExchangesFor12RenewalsOf3Claims': fault_controls(root, clients[0]),
            'provider': 'disposable bare Git remotes'}


if __name__ == '__main__':
    scenario = sys.argv[1:]
    if scenario not in ([], ['delivery'], ['pilot'], ['short-locks']):
        sys.exit('usage: verify-concurrent-delivery.py [delivery|pilot|short-locks]')
    with TemporaryDirectory(prefix='umpire-concurrent-delivery-') as directory:
        measure = short_locks if scenario == ['short-locks'] else pilot
        report = measure(Path(directory).resolve())
    if scenario and scenario != ['short-locks']:
        report = {'actual': report['actual'], 'environment': 'disposable-git'}
    print(json.dumps(report, sort_keys=True))
