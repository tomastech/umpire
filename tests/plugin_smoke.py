"""Verify packaged Umpire artifacts and disposable Claude Code discovery."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

SOURCE = Path(__file__).resolve().parents[1]
BUNDLE = SOURCE / 'dist/plugin'
PLUGIN = 'umpire@umpire'
SKILLS = {'umpire:umpire', 'umpire:review', 'umpire:verify'}


def verify_bundle(installed):
    index = (BUNDLE / 'build.json').read_bytes()
    if (installed / 'build.json').read_bytes() != index:
        raise ValueError('Installed bundle differs from the build')
    build = json.loads(index)
    files = set()
    for path in installed.rglob('*'):
        if path.is_symlink() or not (path.is_file() or path.is_dir()):
            raise ValueError('Unexpected link or special file in installed bundle')
        if path.is_file():
            files.add(path.relative_to(installed).as_posix())
    if files != set(build['files']) | {'build.json'}:
        raise ValueError('Installed file inventory differs from the build')
    for name, digest in build['files'].items():
        if hashlib.sha256((installed / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f'Installed file differs from the build: {name}')
    return {
        'bundleDigest': hashlib.sha256(index).hexdigest(),
        'pluginVersion': build['version'],
        'sourceRevision': build.get('sourceRevision'),
        'referenceChecks': build['referenceChecks'],
    }


def host_receipt(host, host_version, installed, discovered, profile='disposable'):
    assert SKILLS == discovered.keys(), f'Unexpected Umpire skills: {sorted(discovered)}'
    for name in sorted(SKILLS):
        relative = Path('skills') / name.split(':')[1] / 'SKILL.md'
        path = discovered[name]
        assert path.resolve() == (installed / relative).resolve(), name
        source = (SOURCE / relative).read_bytes()
        assert path.read_bytes() == source == (BUNDLE / relative).read_bytes(), name
    return {
        **verify_bundle(installed),
        'host': host,
        'hostVersion': host_version,
        'profile': profile,
        'enabledSkills': sorted(SKILLS),
        'modelTurns': 0,
    }


def claude_smoke(public_marketplace=False):
    with TemporaryDirectory(prefix='umpire-claude-') as directory:
        fixture = Path(directory).resolve()
        config = fixture / 'config'
        config.mkdir()
        (config / '.claude.json').write_text(json.dumps({
            'projects': {str(fixture): {'hasTrustDialogAccepted': True}},
        }))
        env = dict(os.environ, CLAUDE_CONFIG_DIR=str(config),
                   CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC='1',
                   DISABLE_NONESSENTIAL_MODEL_CALLS='1', DISABLE_AUTOUPDATER='1')

        def call(*args, request=None):
            return subprocess.run(['claude', *args], cwd=fixture, env=env, input=request,
                                  text=True, capture_output=True, check=True, timeout=45).stdout

        source = 'tomastech/umpire#marketplace' if public_marketplace else str(BUNDLE.parent)
        call('plugin', 'marketplace', 'add', '--json', source)
        call('plugin', 'install', '--json', PLUGIN)
        entry = next(p for p in json.loads(call('plugin', 'list', '--json'))
                     if p['id'] == PLUGIN and p['enabled'])
        installed = Path(entry.get('readFromFolder') or entry['installPath'])
        request = {'type': 'control_request', 'request_id': 'umpire-smoke',
                   'request': {'subtype': 'initialize'}}
        stream = call('-p', '--no-session-persistence', '--input-format', 'stream-json',
                      '--output-format', 'stream-json', '--verbose',
                      request=json.dumps(request) + '\n')
        responses = (json.loads(line) for line in stream.splitlines())
        response = next(event['response'] for event in responses
                        if event.get('type') == 'control_response'
                        and event['response'].get('request_id') == 'umpire-smoke')
        assert response['subtype'] == 'success'
        commands = {command['name'] for command in response['response']['commands']}
        discovered = {name: installed / 'skills' / name.split(':')[1] / 'SKILL.md'
                      for name in commands if name.startswith('umpire:')}
        assert any('plugin:umpire:umpire:' in line and 'Connected' in line
                   for line in call('mcp', 'list').splitlines()), 'Umpire MCP server did not connect'
        return {**host_receipt('claude', call('--version').strip(), installed, discovered),
                'mcpConnected': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--public-marketplace', action='store_true',
                      help='Install the published marketplace branch in a disposable profile')
    mode.add_argument('--installed-path', type=Path,
                        help='Compare an existing installation with the standard build without starting a host')
    args = parser.parse_args()
    if args.installed_path is not None:
        report = {**verify_bundle(args.installed_path.resolve()), 'profile': 'installed-artifact'}
    else:
        report = claude_smoke(args.public_marketplace)
    print(json.dumps(report, sort_keys=True))


if __name__ == '__main__':
    main()
