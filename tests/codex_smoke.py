"""Verify a built Umpire plugin in disposable or existing Codex profiles."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import queue
import subprocess
import tempfile
import threading
import time
import uuid

from plugin_smoke import PLUGIN, SOURCE, host_receipt


@contextmanager
def connection(project, env):
    process = subprocess.Popen(['codex', 'app-server', '--listen', 'stdio://'],
                               cwd=project, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, text=True)
    messages = queue.Queue()
    def receive():
        for line in process.stdout:
            messages.put(json.loads(line))
        messages.put(None)
    reader = threading.Thread(target=receive, daemon=True)
    reader.start()
    sequence = 0
    def call(method, params, notify=False):
        nonlocal sequence
        sequence += 1
        message = {'method': method, 'params': params}
        if not notify:
            message['id'] = sequence
        process.stdin.write(json.dumps(message) + '\n')
        process.stdin.flush()
        if notify:
            return
        end = time.monotonic() + 45
        while time.monotonic() < end:
            packet = messages.get(timeout=max(0.01, end-time.monotonic()))
            if packet is None:
                raise RuntimeError('Codex closed before replying to ' + method)
            if packet.get('id') == sequence:
                if 'error' in packet:
                    raise RuntimeError(f"{method} failed: {packet['error']}")
                return packet['result']
        raise TimeoutError(method)
    try:
        yield call
    finally:
        process.stdin.close()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)
        reader.join(timeout=2)


def discover(call, project, env, profile, install_local=False):
    call('initialize', {'clientInfo': {'name': 'umpire_smoke', 'title':'Umpire smoke','version':'1'},
                        'capabilities': {'experimentalApi': True, 'requestAttestation': False}})
    call('initialized', {}, True)
    if install_local:
        call('plugin/install', {'marketplacePath': str(SOURCE / '.agents/plugins/marketplace.json'),
                                'pluginName': 'umpire'})
    catalog = call('plugin/list', {'cwds':[str(project)], 'marketplaceKinds':['local']})
    installed = next(p for m in catalog['marketplaces'] for p in m['plugins']
                     if p['id'] == PLUGIN and p['installed'] and p['enabled'])
    skills = call('skills/list', {'cwds':[str(project)],'forceReload':True})
    installed_skills = {s['name']: Path(s['path']) for entry in skills['data'] for s in entry['skills']
                        if s.get('pluginId') == installed['id'] and s['enabled']}
    bundle = installed_skills['umpire:umpire'].parents[2]
    version = subprocess.check_output(['codex', '--version'], env=env, text=True, timeout=10).strip()
    receipt = host_receipt('codex', version, bundle, installed_skills, profile)
    return installed, receipt


def disposable_smoke(public_marketplace=False):
    with tempfile.TemporaryDirectory(prefix='umpire-codex-') as folder:
        root = Path(folder)
        project = root / 'fixture'
        project.mkdir()
        env = dict(os.environ, HOME=str(root), XDG_STATE_HOME=str(root / '.local/state'),
                   CODEX_HOME=str(root / 'codex'), UMPIRE_DATA_DIR=str(root / 'journal'))
        Path(env['CODEX_HOME']).mkdir()
        subprocess.run(['git', 'init', '-q', str(project)], env=env, check=True)
        subprocess.run(['bun', str(SOURCE / 'dist/plugin/runtime/cli.js'), 'setup', '--root', str(project),
                        '--tracker', 'github', '--review', 'risk-based', '--workflows', 'both', '--apply'],
                       env=env, check=True, stdout=subprocess.DEVNULL)
        # Seed a known v1 report outside the host's new plugin data directory.
        journal = Path(env['UMPIRE_DATA_DIR'])
        journal.mkdir(mode=0o700)
        run_id = str(uuid.uuid4())
        entry = {'schemaVersion':1,'id':run_id,'repo':'example/fixture','projectURL':'https://github.com/users/example/projects/1',
                 'scope':'Public fictional upgrade report','deliveryBranch':'fixture/delivery','phase':'blocked',
                 'revision':{'head':'a'*40,'base':'b'*40,'criteriaHash':'c'*64},
                 'authority':{'instruction':'Fictional report','editingWorkers':False,'parentMerge':'human'},
                 'capabilities':dict.fromkeys(['namedAgents','subagents','notifications','browser','apps','hooks'],False),
                 'criteria':[{'id':'test','description':'A known fixture','authority':'agent','required':True}],
                 'evidence':[],'requiredClaims':['issue-1'],'claims':[],'dependencies':[]}
        (journal/(run_id+'.json')).write_text(json.dumps({'schemaVersion':1,'generation':7,'run':entry,'operations':[]}))
        source = ['tomastech/umpire', '--ref', 'marketplace'] if public_marketplace else [str(SOURCE)]
        for args in (['marketplace', 'add', *source], ['add', PLUGIN]):
            subprocess.run(['codex', 'plugin', *args, '--json'], check=True, cwd=project, env=env,
                           stdout=subprocess.DEVNULL, timeout=60)
        with connection(project, env) as call:
            installed, receipt = discover(call, project, env, "disposable")
            thread = call('thread/start', {'cwd':str(project),'sandbox':'read-only','approvalPolicy':'never',
                                           'ephemeral':True})['thread']['id']
            end = time.monotonic() + 12
            while True:
                rows = []
                cursor = None
                while True:
                    page = call('mcpServerStatus/list', {'threadId':thread,'limit':100,'cursor':cursor})
                    rows.extend(page['data'])
                    cursor = page.get('nextCursor')
                    if not cursor:
                        break
                server = next((s for s in rows if s.get('pluginId') == installed['id']
                               and s.get('runtimeStatus')=='connected' and not s.get('toolsError')
                               and 'umpire_validate' in s['tools']), None)
                if server:
                    break
                if time.monotonic() >= end:
                    raise RuntimeError(('Missing plugin tools', [(r['name'], r['pluginId'],r.get('runtimeStatus'),list(r['tools'])[:3],r.get('toolsError')) for r in rows]))
                time.sleep(.3)
            result = call('mcpServer/tool/call', {'threadId':thread,'server':server['name'],'tool':'umpire_validate',
                          'arguments':{'kind':'assignment','value':{'schemaVersion':99}}})
            assert not result.get('isError') and result['structuredContent']['data']['valid'] is False
            # This dedicated test home contains exactly one installed plugin. Ask the bundled
            # setup command to bind its host-created data directory before any stateful call.
            data_root = Path(env['CODEX_HOME']) / 'plugins' / 'data' / 'agent-plugins'
            [installed_data] = [path for path in data_root.iterdir() if path.is_dir()]
            subprocess.run(['bun',str(SOURCE/'dist/plugin/runtime/cli.js'),'bind-journal',
                            '--plugin-runs',str((installed_data/'runs').resolve()),'--previous-runs',str(journal.resolve())],
                           check=True,env=env,stdout=subprocess.DEVNULL,timeout=15)
            observation = call('mcpServer/tool/call', {'threadId':thread,'server':server['name'],'tool':'umpire_inspect',
                               'arguments':{'runId':run_id}})
            assert not observation.get('isError'), ('Installed host did not select the bound journal', [str(p.relative_to(root)) for p in root.rglob('owner.lock')])
            saved = observation['structuredContent']['data']
            assert saved['runId'] == run_id and saved['generation'] == 7 and saved['repo']=='example/fixture'
            def readiness(tool, arguments):
                reply = call('mcpServer/tool/call', {'threadId': thread, 'server': server['name'],
                                                      'tool': tool, 'arguments': arguments})
                assert not reply.get('isError'), tool
                return reply['structuredContent']['data']
            access = readiness('umpire_capabilities', {'projectRoot': str(project)})
            assert Path(access['projectRoot']) == project.resolve()
            assert access['writesEnabled'] and access['workflows'] == ['intake', 'delivery']
            identity = readiness('umpire_runtime_identity', {})
            assert identity == {'sourceRevision': receipt['sourceRevision'], 'version': receipt['pluginVersion']}
            expected = {**identity, 'sourceRevision': identity['sourceRevision'] or {'head':'a'*40, 'tree':'b'*40}}
            assert readiness('umpire_runtime_identity', {'expected': expected})['matchesCandidate'] == bool(identity['sourceRevision'])
            assert not readiness('umpire_runtime_identity', {'expected': {**expected,'version':'other'}})['matchesCandidate']
            plan = readiness('umpire_plan_work', {'work':'maintenance', 'criterionId':'AC-1', 'risks':[], 'unknownOwner':False})
            assert plan['review']['role'] == 'lead' and plan['investigations'] == []
            request = {'id': run_id, 'target': {'kind': 'delivery', 'runId': run_id}, 'executor': 'host'}
            initial = readiness('umpire_readiness_run', request)
            assert initial['report']['state'] == 'awaiting-host'
            source = initial['report']['source']
            for role in ['scout', 'evidence-checker']:
                citation = next(f['id'] for f in source['facts'] if f['role'] == role)
                readiness('umpire_readiness_run', {**request, 'returned': {
                    'role': role, 'fingerprint': source['fingerprint'], 'citations': [citation]}})
            projection = readiness('umpire_readiness_view', {'path': initial['path']})
            assert projection['id'] == run_id and projection['state'] == 'complete'
            assert len(projection['findings']) == 2 and projection['authoritative'] is False
            print(json.dumps({**receipt, 'connectedIdentity': identity, 'installed': installed['id'], 'server':server['name'],
                              'tool':'umpire_validate', 'rejectedMalformedAssignment':True,'knownJournalGeneration':7,'readiness':'complete','specialists':2}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--public-marketplace', action='store_true',
                      help='Install the published marketplace branch in a disposable profile')
    mode.add_argument('--existing-profile', action='store_true',
                        help='Discover the enabled plugin without reinstalling or starting a chat')
    mode.add_argument('--install-local', action='store_true',
                        help='Install from this checkout by catalog path, then verify the enabled bundle')
    args = parser.parse_args()
    if args.existing_profile or args.install_local:
        with connection(SOURCE, os.environ) as call:
            _, receipt = discover(call, SOURCE, os.environ, 'existing-profile', args.install_local)
        print(json.dumps(receipt, sort_keys=True))
        return
    disposable_smoke(args.public_marketplace)


if __name__ == '__main__':
    main()
