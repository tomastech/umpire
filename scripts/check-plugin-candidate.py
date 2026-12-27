"""Check a disposable Umpire candidate or rebuild and apply the local plugin."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / 'dist/plugin'
PLUGIN = 'umpire@umpire'
RELOAD = {'codex': 'Open a new Codex chat.',
          'claude': 'Run /reload-plugins or open a new Claude Code session.'}


def run(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=180)


def require_local_marketplace(host):
    if not shutil.which(host):
        raise SystemExit(f'{host}: the CLI is required to apply Umpire.')
    inventory = json.loads(run(host, 'plugin', 'marketplace', 'list', '--json'))
    entries = inventory['marketplaces'] if host == 'codex' else inventory
    catalogs = [row for row in entries if row.get('name') == 'umpire']
    local = [row for row in catalogs
             if (row.get('marketplaceSource') or {}).get('sourceType', 'local') == 'local']
    roots = {Path(path).resolve() for row in local
             if (path := row.get('root') or row.get('installLocation'))}
    if not catalogs and any(row.get('name') == 'umpire-local' for row in entries):
        raise SystemExit(f'{host}: migrate umpire-local to umpire first. See INSTALL.md.')
    if len(roots) > 1 or (host == 'claude' and len(catalogs) > 1):
        raise SystemExit(f'{host}: conflicting local umpire marketplaces. Select one source first.')
    if host == 'claude' and roots == {ROOT}:
        raise SystemExit('claude: register the local build from dist instead of the source root. See INSTALL.md.')
    if roots != {BUNDLE.parent if host == 'claude' else ROOT}:
        raise SystemExit(f'{host}: run from the checkout registered as umpire in this host profile.')


def claude_installation():
    entries = [row for row in json.loads(run('claude', 'plugin', 'list', '--json'))
               if row['id'] == PLUGIN and row['enabled']]
    if len(entries) != 1 or not entries[0].get('scope'):
        raise SystemExit(f'claude: enable exactly one scoped installation of {PLUGIN} before applying.')
    return entries[0]


def read_bundle(path):
    return json.loads(run('python3', '-B', 'tests/plugin_smoke.py', '--installed-path', str(path)))


def install(host, expected):
    if host == 'codex':
        installed = json.loads(run('python3', '-B', 'tests/codex_smoke.py', '--install-local'))
    else:
        scope = claude_installation()['scope']
        run(host, 'plugin', 'update', PLUGIN, '--scope', scope, '--json')
        entry = claude_installation()
        if entry['scope'] != scope or entry.get('version') != expected['pluginVersion']:
            raise SystemExit('claude: installed scope or cached version differs from the build. Check plugin list.')
        installed = read_bundle(Path(entry.get('readFromFolder') or entry['installPath']))
    if expected['bundleDigest'] != installed['bundleDigest']:
        raise SystemExit(f'{host}: the installed bundle differs from the expected build.')
    return installed


def activate(host, expected):
    require_local_marketplace(host)
    revision = expected.get('sourceRevision')
    if not revision or run('git', 'status', '--porcelain').strip() or run('git', 'rev-parse', 'HEAD').strip() != revision['head']:
        raise SystemExit('Activation requires the clean, committed revision that passed the candidate check.')
    if read_bundle(BUNDLE)['bundleDigest'] != expected['bundleDigest']:
        raise SystemExit('The built candidate changed during verification. Repeat the check before activating.')
    return install(host, expected)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('host', nargs='?', choices=RELOAD)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--activate', action='store_true', help='Update the registered local plugin after verification')
    mode.add_argument('--apply', nargs='?', const='both', choices=['both', *RELOAD],
                      help='Rebuild and apply to both local hosts or the selected host')
    args = parser.parse_args(argv)
    if bool(args.host) == bool(args.apply):
        parser.error('Choose a candidate host or --apply.')
    if args.apply:
        hosts = tuple(RELOAD) if args.apply == 'both' else (args.apply,)
        for host in hosts:
            require_local_marketplace(host)
        if 'claude' in hosts:
            claude_installation()
    subprocess.run(['bun', 'run', 'build'], cwd=ROOT, check=True)
    if args.apply:
        expected = read_bundle(BUNDLE)
        for host in hosts:
            installed = install(host, expected)
            print(f'{host}: applied Umpire {installed["pluginVersion"]}. {RELOAD[host]}', flush=True)
        return
    driver = 'codex_smoke.py' if args.host == 'codex' else 'plugin_smoke.py'
    receipt = json.loads(run('python3', '-B', 'tests/' + driver))
    result = {'candidate': receipt}
    if args.activate:
        result['installed'] = activate(args.host, receipt)
        result['next'] = RELOAD[args.host]
    if receipt['sourceRevision']:
        result['expectedRuntime'] = {'version': receipt['pluginVersion'], 'sourceRevision': receipt['sourceRevision']}
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
