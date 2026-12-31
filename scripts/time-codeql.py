import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def query_group(queries, group):
    if len(queries) < 2 or len(set(queries)) != len(queries):
        raise ValueError('Expected distinct CodeQL queries')
    ordered = sorted(queries)
    return {'full': ordered, 'even': ordered[::2], 'odd': ordered[1::2]}[group]


def fingerprint(result):
    location, = result['locations']
    physical = location['physicalLocation']
    artifact = physical['artifactLocation']
    return digest([result['ruleId'], artifact['uri'], artifact.get('uriBaseId'),
                   physical.get('region'), result['message']])


def findings(run):
    if not run.get('invocations') or not all(item.get('executionSuccessful') is True for item in run['invocations']):
        raise ValueError('Missing successful CodeQL invocation')
    return [fingerprint(r) for r in run['results']]


def scan(group, work):
    tools = Path(os.environ['RUNNER_TOOL_CACHE']) / 'CodeQL'
    cli = max(tools.glob('*/x64/codeql/codeql'), key=lambda p: tuple(map(int, p.parts[-4].split('.'))))
    pack = 'codeql/javascript-queries'
    queries = json.loads(subprocess.check_output([cli, 'resolve', 'queries', '--format=json', pack]))
    selected = query_group(queries, group)
    db, output = work / 'db', work / 'results.sarif'
    started = time.monotonic()
    subprocess.run([cli, 'database', 'create', db, '--language=javascript-typescript',
                    '--source-root=.', '--threads=0'], check=True)
    created = time.monotonic()
    subprocess.run([cli, 'database', 'analyze', db, *selected, '--threads=0',
                    '--format=sarifv2.1.0', '--output', output], check=True)
    finished = time.monotonic()
    run, = json.loads(output.read_text())['runs']
    return {'identity': digest([os.environ['GITHUB_SHA'], str(cli), sorted(queries)]),
            'queries': [digest(q) for q in selected], 'alerts': findings(run),
            'create': round(created - started, 2), 'seconds': round(finished - started, 2)}


def compare(samples):
    full, even, odd = (samples[name] for name in ('full', 'even', 'odd'))
    if not full['identity'] == even['identity'] == odd['identity']:
        raise ValueError('Revision, CodeQL bundle or suite changed')
    if not even['queries'] or not odd['queries'] or len(set(full['queries'])) != len(full['queries']):
        raise ValueError('Missing or duplicate queries')
    for key in ('queries', 'alerts'):
        if sorted(full[key]) != sorted(even[key] + odd[key]):
            raise ValueError(f'CodeQL {key} differ across runs')
    print(f"Matched {len(full['queries'])} requested queries and {len(full['alerts'])} alerts")
    print(f"Full scan {full['seconds']}s, parallel scans {max(even['seconds'], odd['seconds'])}s "
          "(database creation and analysis only)")


if __name__ == '__main__':
    mode, = sys.argv[1:]
    if mode == 'compare':
        compare({k: json.loads(v['outputs']['sample']) for k, v in json.loads(os.environ['SAMPLES']).items()})
    else:
        with TemporaryDirectory(dir=os.environ['RUNNER_TEMP']) as directory:
            result = scan(mode, Path(directory))
        print(f"{mode} ran {len(result['queries'])} queries in {result['seconds']}s "
              f"including {result['create']}s for database creation")
        with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
            print('sample=' + json.dumps(result), file=out)
