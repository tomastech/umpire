"""Offline project-ID binding fixtures; no command execution or GitHub access."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'project_update_plan.py'
SPEC = importlib.util.spec_from_file_location('umpire_project_update_plan', SCRIPT)
PLANNER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PLANNER)
PROJECT = 'opaque-project:id'
URL = 'https://github.com/example/repo/issues/7'


def connection(values):
    return {'totalCount': len(values), 'nodes': values}


def snapshot():
    return {
        'schemaVersion': 1, 'kind': 'project', 'readOnly': True, 'complete': True,
        'observedAt': '2000-01-01T00:00:00Z', 'pages': 2, 'bytes': 1000, 'notice': 'Discovery only.',
        'identity': {'__typename': 'ProjectV2', 'id': PROJECT, 'number': 1, 'title': 'Example',
                     'url': 'https://github.com/users/example/projects/1', 'closed': False,
                     'owner': {'__typename': 'User', 'login': 'example'}},
        'fields': [
            {'__typename': 'ProjectV2Field', 'id': 'opaque-title', 'name': 'Title', 'dataType': 'TITLE'},
            {'__typename': 'ProjectV2SingleSelectField', 'id': 'opaque-status', 'name': 'Status',
             'dataType': 'SINGLE_SELECT', 'options': [
                 {'id': 'opaque-ready', 'name': 'Ready'}, {'id': 'opaque-review', 'name': 'In review'},
                 {'id': 'opaque-done', 'name': 'Done'}]}
        ],
        'items': [{'id': 'opaque-item', 'isArchived': False, 'content': {
            '__typename': 'Issue', 'id': 'opaque-content', 'title': 'Example issue', 'number': 7, 'url': URL,
            'repository': {'nameWithOwner': 'example/repo'}, 'state': 'OPEN',
            'labels': connection([]), 'assignees': connection([])},
            'fieldValues': connection([{'__typename': 'ProjectV2ItemFieldSingleSelectValue',
                'name': 'Ready', 'optionId': 'opaque-ready', 'field': {'id': 'opaque-status', 'name': 'Status'}}])}],
        'limitations': ['Only selected field-value types are expanded.']
    }


def update(option='In review', field='Status', url=URL):
    return {'contentURL': url, 'fieldName': field, 'optionName': option}


class ProjectPlanTest(unittest.TestCase):
    def assert_blocked(self, code, source=None, updates=None, project=PROJECT):
        with self.assertRaisesRegex(PLANNER.PlanError, '^' + code + '$'):
            PLANNER.build_plan(snapshot() if source is None else source, project,
                               [update()] if updates is None else updates)

    def test_exact_argv_uses_live_opaque_ids_and_preserves_original_provenance(self):
        source = snapshot()
        original = deepcopy(source)
        plan = PLANNER.build_plan(source, PROJECT, [update()])
        self.assertEqual(['gh', 'project', 'item-edit', '--id', 'opaque-item', '--project-id', PROJECT,
                          '--field-id', 'opaque-status', '--single-select-option-id', 'opaque-review'],
                         plan['actions'][0]['argv'])
        self.assertEqual('update', plan['actions'][0]['operation'])
        self.assertEqual(source['observedAt'], plan['snapshotProvenance']['observedAt'])
        self.assertEqual(source['identity'], plan['snapshotProvenance']['identity'])
        self.assertFalse(plan['executed'])
        self.assertIn('stale, non-atomic', plan['warning'])
        self.assertEqual(original, source)
        self.assertEqual(plan, PLANNER.build_plan(source, PROJECT, [update()]))

    def test_matching_option_id_is_noop_and_identical_requests_are_coalesced(self):
        plan = PLANNER.build_plan(snapshot(), PROJECT, [update('Ready'), update('Ready')])
        self.assertEqual(2, plan['requestedCount'])
        self.assertEqual(1, len(plan['actions']))
        self.assertEqual('noop', plan['actions'][0]['operation'])
        self.assertIsNone(plan['actions'][0]['argv'])
        self.assertEqual([], PLANNER.build_plan(snapshot(), PROJECT, [])['actions'])

    def test_explicit_done_is_only_requested_metadata_not_an_acceptance_decision(self):
        plan = PLANNER.build_plan(snapshot(), PROJECT, [update('Done')])
        self.assertEqual('opaque-done', plan['actions'][0]['argv'][-1])
        self.assertFalse(plan['executed'])
        self.assertNotIn('accepted', plan)
        self.assertIn('does not establish completion', plan['warning'])

    def test_draft_pr_can_explicitly_enter_review_but_draft_issue_cannot(self):
        source = snapshot()
        content = source['items'][0]['content']
        pr_url = URL.replace('/issues/', '/pull/')
        content.update(__typename='PullRequest', url=pr_url, isDraft=True)
        plan = PLANNER.build_plan(source, PROJECT, [update(url=pr_url)])
        self.assertEqual('opaque-review', plan['actions'][0]['optionId'])
        content.update(__typename='DraftIssue', url=URL)
        self.assert_blocked('draft_item', source)

    def test_unrelated_archived_null_and_draft_entries_do_not_block_valid_target(self):
        source = snapshot()
        for number, content in [(8, None), (9, {'__typename': 'DraftIssue', 'id': 'draft', 'title': 'Draft'}),
                                (10, {**source['items'][0]['content'], 'id': 'other', 'number': 10,
                                      'url': URL.replace('/7', '/10')})]:
            source['items'].append({'id': f'other-{number}', 'isArchived': True,
                                    'content': content, 'fieldValues': connection([])})
        self.assertEqual('update', PLANNER.build_plan(source, PROJECT, [update()])['actions'][0]['operation'])

    def test_missing_archived_inaccessible_and_duplicate_membership_are_blocked(self):
        self.assert_blocked('missing_or_ambiguous_membership', updates=[update(url=URL.replace('/7', '/8'))])
        source = snapshot()
        source['items'][0]['isArchived'] = True
        self.assert_blocked('archived_item', source)
        source['items'][0]['content'] = None
        self.assert_blocked('missing_or_ambiguous_membership', source)
        source = snapshot()
        source['items'].append({**deepcopy(source['items'][0]), 'id': 'duplicate-membership'})
        self.assert_blocked('missing_or_ambiguous_membership', source)

    def test_field_and_option_names_require_unique_live_single_select_matches(self):
        self.assert_blocked('missing_or_ambiguous_field', updates=[update(field='Priority')])
        self.assert_blocked('wrong_field_type', updates=[update(field='Title')])
        self.assert_blocked('missing_or_ambiguous_option', updates=[update('Unknown')])
        source = snapshot()
        source['fields'].append({**deepcopy(source['fields'][1]), 'id': 'second-status'})
        self.assert_blocked('missing_or_ambiguous_field', source)
        source = snapshot()
        source['fields'][1]['options'].append({'id': 'another-review', 'name': 'In review'})
        self.assert_blocked('missing_or_ambiguous_option', source)

    def test_current_value_binding_must_agree_with_field_id_type_name_and_option(self):
        mutations = [
            lambda value: value['field'].update(id='missing-field'),
            lambda value: value['field'].update(id='opaque-title'),
            lambda value: value['field'].update(name='Renamed field'),
            lambda value: value.update(optionId='stale-option-id'),
            lambda value: value.update(name='In review')
        ]
        for mutate in mutations:
            source = snapshot()
            mutate(source['items'][0]['fieldValues']['nodes'][0])
            self.assert_blocked('invalid_value_binding', source)
        source = snapshot()
        values = source['items'][0]['fieldValues']
        values['nodes'].append(deepcopy(values['nodes'][0]))
        values['totalCount'] = 2
        self.assert_blocked('invalid_value_binding', source)

    def test_unset_single_select_produces_update_and_ignores_opaque_other_value_types(self):
        source = snapshot()
        source['items'][0]['fieldValues'] = connection([{'__typename': 'ProjectV2ItemFieldTextValue'}])
        self.assertEqual('update', PLANNER.build_plan(source, PROJECT, [update()])['actions'][0]['operation'])

    def test_wrong_identity_schema_incomplete_and_nested_truncation_cannot_plan(self):
        for key, value in [('schemaVersion', 2), ('schemaVersion', True), ('kind', 'claims'),
                           ('readOnly', False), ('complete', False), ('observedAt', '2000-01-01'), ('pages', 0)]:
            source = snapshot()
            source[key] = value
            self.assert_blocked('invalid_snapshot', source)
        self.assert_blocked('project_mismatch', project='another-project')
        source = snapshot()
        source['identity']['url'] = 'https://github.com/users/someone/projects/1'
        self.assert_blocked('project_mismatch', source)
        for key in ('fieldValues', 'labels', 'assignees'):
            source = snapshot()
            target = source['items'][0] if key == 'fieldValues' else source['items'][0]['content']
            target[key]['totalCount'] += 1
            self.assert_blocked('nested_truncation', source)

    def test_content_url_is_exact_canonical_identity_not_a_normalized_alias(self):
        for url in (URL + '/', URL + '#fragment', URL + '?query=x', URL.replace('https:', 'http:'), '/private/input'):
            self.assert_blocked('invalid_update', updates=[update(url=url)])
        source = snapshot()
        source['items'][0]['content']['repository']['nameWithOwner'] = 'other/repo'
        self.assert_blocked('invalid_snapshot', source)
        source = snapshot()
        source['items'][0]['content']['__typename'] = 'PullRequest'
        self.assert_blocked('wrong_content_type', source)

    def test_conflicting_requests_limits_and_duplicate_machine_ids_fail(self):
        self.assert_blocked('conflicting_updates', updates=[update(), update('Done')])
        self.assert_blocked('invalid_updates', updates=[update()] * (PLANNER.UPDATE_LIMIT + 1))
        self.assert_blocked('invalid_update', updates=[{**update(), 'acceptance': 'Pass'}])
        source = snapshot()
        source['fields'][1]['options'].append(source['fields'][1]['options'][0])
        self.assert_blocked('duplicate_option_id', source)
        source = snapshot()
        source['items'].append(deepcopy(source['items'][0]))
        self.assert_blocked('duplicate_item_id', source)

    def call_main(self, source, updates):
        with tempfile.TemporaryDirectory(prefix='umpire-plan-') as directory:
            paths = [Path(directory) / 'snapshot.json', Path(directory) / 'updates.json']
            for path, data in zip(paths, (source, updates)):
                path.write_bytes(data)
            output, error = io.StringIO(), io.StringIO()
            with patch('subprocess.Popen') as processes, patch('socket.socket') as network, \
                    redirect_stdout(output), redirect_stderr(error):
                code = PLANNER.main(['--snapshot', str(paths[0]), '--project-id', PROJECT, '--updates', str(paths[1])])
            processes.assert_not_called()
            network.assert_not_called()
            return code, output.getvalue(), error.getvalue()

    def test_cli_hashes_exact_inputs_and_never_launches_commands_or_network(self):
        source, updates = json.dumps(snapshot()).encode(), json.dumps([update()]).encode()
        code, output, error = self.call_main(source, updates)
        self.assertEqual((0, ''), (code, error))
        plan = json.loads(output)
        self.assertEqual({'snapshot': hashlib.sha256(source).hexdigest(), 'updates': hashlib.sha256(updates).hexdigest()},
                         plan['inputSha256'])

    def test_error_after_valid_update_emits_no_partial_executable_plan(self):
        code, output, error = self.call_main(json.dumps(snapshot()).encode(), json.dumps([update(), update(field='Missing')]).encode())
        self.assertEqual((1, ''), (code, output))
        failure = json.loads(error)
        self.assertEqual('missing_or_ambiguous_field', failure['error'])
        self.assertNotIn('argv', failure)
        self.assertNotIn('actions', failure)

    def test_bad_json_oversize_and_unknown_arguments_do_not_expose_raw_inputs(self):
        for raw in (b'{"private":"/private/credential",broken}', b'{"schemaVersion":1,"schemaVersion":2}', b'{"value":NaN}',
                    b'\xff', b'[' * 3000 + b'0' + b']' * 3000):
            code, output, error = self.call_main(raw, b'[]')
            self.assertEqual((1, ''), (code, output))
            self.assertNotIn('/private/credential', error)
            self.assertNotIn('Traceback', error)
        with patch.object(PLANNER, 'UPDATES_LIMIT', 8):
            code, output, error = self.call_main(json.dumps(snapshot()).encode(), b' ' * 9)
            self.assertEqual((1, ''), (code, output))
            self.assertEqual('input_limit', json.loads(error)['error'])
        output, error = io.StringIO(), io.StringIO()
        with redirect_stdout(output), redirect_stderr(error):
            self.assertEqual(1, PLANNER.main(['--execute', '/private/credential']))
        self.assertNotIn('/private/credential', error.getvalue())

    @unittest.skipUnless(hasattr(os, 'mkfifo'), 'Named pipes are unavailable on this platform')
    def test_fifo_is_rejected_before_opening_or_waiting_for_a_writer(self):
        with tempfile.TemporaryDirectory(prefix='umpire-plan-fifo-') as directory:
            path = Path(directory) / 'snapshot.fifo'
            os.mkfifo(path)
            with patch.object(Path, 'open', side_effect=AssertionError('FIFO must never be opened')) as opening:
                with self.assertRaisesRegex(PLANNER.PlanError, '^input_not_regular$'):
                    PLANNER.load_input(str(path), PLANNER.SNAPSHOT_LIMIT)
            opening.assert_not_called()


if __name__ == '__main__':
    unittest.main()
