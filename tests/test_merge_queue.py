"""Verify the cumulative merge group and replacement through a read-only provider double."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from merge_queue import observe

BASE, A, B, GA, GB, REPLACEMENT = [c * 40 for c in 'abcdef']
START, END = '2026-01-01T12:00:00Z', '2026-01-01T12:01:00Z'
REPO, TARGET = 'example/team', 'release/trunk'


class Provider:
    def __init__(self):
        self.members = {1: (A, BASE, GA), 2: (B, GA, GB)}
        self.landed = False
        self.reads = []
        self.checks = {A: 'success', B: 'success', GB: 'failure'}
        self.workflow = 17
        self.tip = BASE
        self.landed_times = {}

    def member(self, number, target):
        self.reads.append(('member', number))
        head, _, group = self.members[number]
        enqueue = {'createdAt': START, 'enqueuedAt': START, 'id': f'entry-{number}', 'enqueuer': {'login': 'maintainer'}, 'mergeQueue': {'id': 'queue'}}
        row = {'number': number, 'url': f'https://github.com/{REPO}/pull/{number}',
               'headRefOid': head, 'baseRefName': TARGET}
        if self.landed:
            row.update(state='MERGED', mergedAt=self.landed_times.get(number, END), mergeCommit={'oid': group}, timelineItems={
                'pageInfo': {'hasPreviousPage': False}, 'nodes': [
                    {**enqueue, '__typename': 'AddedToMergeQueueEvent'},
                    {'__typename': 'RemovedFromMergeQueueEvent', 'reason': 'merged', 'createdAt': END,
                     'beforeCommit': {'oid': group}, 'mergeQueue': {'id': 'queue'}},
                    {'__typename': 'MergedEvent', 'mergeRefName': TARGET, 'commit': {'oid': group}}]})
        else:
            row.update(state='OPEN', mergeQueueEntry={**enqueue, 'headCommit': {'oid': group},
                                                     'baseCommit': {'oid': self.members[number][1]}})
        return {'nameWithOwner': REPO, 'ref': {'target': {'oid': self.tip}}, 'pullRequest': row}

    def landing(self, target, base, terminal):
        if len(set(self.landed_times.values()) | {END}) != 1:
            return None
        return 44 if (base, terminal) == (BASE, self.tip) else None

    def get(self, path, jq=None):
        self.reads.append(('get', path))
        if path.startswith('git/commits/'):
            sha = path.split('/')[-1]
            for head, base, group in self.members.values():
                if sha == group:
                    return {'sha': sha, 'parents': [{'sha': base}, {'sha': head}]}
            return {'sha': sha, 'parents': []}
        if path.startswith('compare/'):
            return {'base': self.tip, 'status': 'identical'}
        assert 'event=merge_group' in path
        sha = path.split('head_sha=')[1].split('&')[0]
        if sha not in self.checks:
            return {'total_count': 0, 'workflow_runs': []}
        return {'total_count': 1, 'workflow_runs': [
            {'id': 445, 'run_attempt': 1, 'workflow_id': self.workflow, 'head_sha': sha, 'event': 'merge_group',
             'repository': {'full_name': REPO}, 'head_repository': {'full_name': REPO},
             'created_at': START, 'updated_at': END, 'head_branch': f'gh-readonly-queue/{TARGET}/example', 'status': 'completed', 'conclusion': self.checks[sha]}]}


class QueueTest(unittest.TestCase):
    def setUp(self):
        self.api = Provider()
        self.plan = dict(repo=REPO, base=BASE, targetBranch=TARGET, primary=2, workflows=[17], enqueuer='maintainer',
                         members=[{'number': 1, 'head': A, 'groupHead': GA}, {'number': 2, 'head': B, 'groupHead': GB}])

    def observe(self):
        return observe(self.plan, self.api)

    def test_individual_green_checks_do_not_accept_a_failing_group(self):
        self.assertEqual(self.observe()['state'], 'failed')
        self.api.checks[GB] = 'success'
        pending = self.observe()
        self.assertEqual(pending['state'], 'tested')
        self.assertEqual([r['enqueueId'] for r in pending['members']], ['entry-1', 'entry-2'])
        self.assertEqual(self.observe(), pending)
        self.plan['enqueuer'] = 'other-account'
        self.assertEqual(self.observe()['state'], 'pending')

    def test_a_retried_first_workflow_invalidates_the_combined_observation(self):
        self.plan['workflows'] = [17, 18]
        get = self.api.get
        first = True
        def racing(path, jq=None):
            nonlocal first
            if not path.startswith('actions/workflows/'):
                return get(path, jq)
            workflow = int(path.split('/')[2])
            self.api.workflow = workflow
            self.api.checks[GB] = 'success' if (workflow == 17) == first else 'failure'
            row = get(path, jq)
            row['workflow_runs'][0].update(id=1000 + workflow, run_attempt=1 if first else 2)
            first = False
            return row
        self.api.get = racing
        for landed in (False, True):
            with self.subTest(landed=landed):
                first = True
                self.api.landed, self.api.tip = landed, GB if landed else BASE
                result = self.observe()
                self.assertEqual(result['state'], 'pending')
                self.assertEqual(result['reason'], 'group_checks_changed')

    def test_replacement_requires_new_checks_and_each_actual_landing(self):
        self.api.checks[GB] = 'success'
        self.api.members = {2: (B, BASE, REPLACEMENT)}
        self.plan['members'] = self.plan['members'][1:]
        self.assertEqual(self.observe()['state'], 'pending')
        self.plan['members'][0]['groupHead'] = REPLACEMENT
        self.assertEqual(self.observe()['state'], 'pending')
        self.api.checks[REPLACEMENT] = 'success'
        self.assertEqual(self.observe()['state'], 'tested')
        self.api.landed, self.api.tip = True, REPLACEMENT
        result = self.observe()
        self.assertEqual(result['state'], 'landed')
        self.assertEqual([m['number'] for m in result['members']], [2])
        self.api.tip = A
        self.assertEqual(self.observe()['state'], 'pending')

    def test_adjacent_separate_merges_cannot_borrow_the_later_workflow(self):
        self.api.checks[GB] = 'success'
        self.api.landed, self.api.tip = True, GB
        self.assertEqual(self.observe()['state'], 'landed')
        self.api.landed_times[1] = '2025-12-30T12:00:00Z'
        self.assertEqual(self.observe()['reason'], 'atomic_queue_landing_unobserved')

    def test_only_the_atomic_branch_update_can_cover_the_landed_group(self):
        self.api.checks[GB] = self.api.checks[GA] = 'success'
        self.api.landed, self.api.tip = True, GB
        full = deepcopy(self.plan)
        self.plan.update(base=GA, members=full['members'][1:])
        self.assertEqual(self.observe()['reason'], 'atomic_queue_landing_unobserved')
        self.plan.update(base=BASE, primary=1, members=full['members'][:1])
        self.assertEqual(self.observe()['reason'], 'atomic_queue_landing_unobserved')

    def test_wrong_workflow_and_missing_group_coverage_fail_closed(self):
        self.api.checks[GB] = 'success'
        self.api.workflow = 100
        self.assertEqual(self.observe()['state'], 'pending')
        self.api.workflow = 17
        self.plan['members'] = deepcopy(self.plan['members'][1:])
        self.assertEqual(self.observe()['state'], 'pending')
