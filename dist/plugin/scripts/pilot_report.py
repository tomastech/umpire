#!/usr/bin/env python3
"""Compare evidence supplied by a pilot team. Reads one local file and writes JSON to stdout."""

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from math import ceil, isfinite
from pathlib import Path
from statistics import median
import sys


WAVES = (5, 15, 50)
OUTCOMES = ('completed', 'failed', 'abandoned', 'open')
TIMINGS = ('correctFeedbackMinutes', 'reviewReadyMinutes', 'reviewWaitMinutes', 'queueWaitMinutes',
           'firstFailureMinutes', 'runnerMinutes', 'duplicateCiMinutes', 'duplicateWorkMinutes',
           'manualPrompts', 'prOpenToMergeMinutes')
TARGETS = {'reviewReadyReductionPct': 20, 'duplicateCiReductionPct': 30,
           'firstFailureIncreasePct': 0}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def timestamp(text):
    require(isinstance(text, str), 'Supply a timezone-qualified timestamp')
    time = datetime.fromisoformat(text.replace('Z', '+00:00'))
    require(time.utcoffset() is not None, 'Supply a timezone-qualified timestamp')
    return time


def named(value):
    return isinstance(value, str) and bool(value.strip())


def number(value, label):
    require(type(value) in (int, float) and isfinite(value) and value >= 0, f'Invalid {label}')
    return value


def count(value, label):
    require(type(value) is int and value >= 0, f'Invalid {label}')
    return value


def unique(items, label):
    require(isinstance(items, list) and all(map(named, items))
            and len(set(items)) == len(items), f'Duplicate or invalid {label}')
    return set(items)


def distribution(rows, field):
    values = sorted(number(row[field], field) for row in rows if row.get(field) is not None)
    n = len(values)
    return {'n': n, 'eligible': len(rows), 'missing': len(rows) - n,
            'coveragePct': 100 * n / len(rows) if rows else None,
            'p50': median(values) if n else None,
            'p90': values[ceil(n * .90) - 1] if n else None,
            'total': sum(values) if n else None}


def rate(numerator, denominator):
    return {'count': numerator, 'denominator': denominator,
            'percent': 100 * numerator / denominator if denominator else None}


def window(data, cutoff, seen):
    start, end = (timestamp(data[k]) for k in ('start', 'end'))
    require(start < end <= cutoff, 'Observation windows must finish by asOf')
    require(named(data['source']) and type(data['workComplete']) is bool
            and type(data['deploymentsComplete']) is bool, 'Supply window inventory sources and coverage')
    last_observed = end
    for kind in ('work', 'deployments'):
        require(isinstance(data[kind], list), 'Supply the observed population')
        for row in data[kind]:
            require(named(row['id']) and named(row['source']), 'Each observation needs an ID and source')
            key = (kind, row['id'])
            require(key not in seen, 'Repeated observation across matched groups')
            seen.add(key)
            at = timestamp(row['at'])
            require(start <= at < end, 'Observation outside its assigned window')
            observed = timestamp(row['observedAt']) if 'observedAt' in row else cutoff
            require(at <= observed <= cutoff, 'Observation outside the reporting cutoff')
            if 'observedAt' in row:
                last_observed = max(last_observed, observed)
            elapsed = (observed - at).total_seconds() / 60
            timings = ('correctFeedbackMinutes', 'reviewReadyMinutes', 'reviewWaitMinutes', 'queueWaitMinutes',
                       'firstFailureMinutes', 'prOpenToMergeMinutes') if kind == 'work' else ('recoveryMinutes',)
            for field in timings:
                if row.get(field) is not None:
                    require(number(row[field], field) <= elapsed, f'{field} extends beyond observed evidence')
                    last_observed = max(last_observed, at + timedelta(minutes=row[field]))
            if kind == 'work' and row.get('reviewWaitMinutes') is not None and row.get('reviewReadyMinutes') is not None:
                review = at + timedelta(minutes=row['reviewReadyMinutes'] + row['reviewWaitMinutes'])
                require(review <= observed, 'First reviewer action extends beyond observed evidence')
                last_observed = max(last_observed, review)
    work, deploys = data['work'], data['deployments']
    outcomes = Counter(row['outcome'] for row in work)
    require(set(outcomes) <= set(OUTCOMES), 'Invalid work outcome')
    for row in work:
        if row.get('hadFailure') is not None:
            require(type(row['hadFailure']) is bool, 'Invalid failure classification')
        require(row['outcome'] != 'failed' or row.get('hadFailure') is not False,
                'Failed work cannot be classified as having no failure')
        if row.get('firstFailureMinutes') is not None:
            require(row.get('hadFailure') is True, 'First failure requires an observed failure')
        if row.get('duplicateCiMinutes') is not None and row.get('runnerMinutes') is not None:
            require(number(row['duplicateCiMinutes'], 'duplicateCiMinutes')
                    <= number(row['runnerMinutes'], 'runnerMinutes'), 'Duplicate CI exceeds runner time')
        if row.get('manualPrompts') is not None:
            count(row['manualPrompts'], 'manualPrompts')
    metrics = {field: distribution(work, field) for field in TIMINGS if field != 'firstFailureMinutes'}
    failures = [row for row in work if row.get('hadFailure') is True]
    metrics['firstFailureMinutes'] = distribution(failures, 'firstFailureMinutes')
    for row in deploys:
        for flag in ('failed', 'rework'):
            require(row.get(flag) is None or type(row[flag]) is bool, f'Invalid {flag} classification')
        if row.get('recoveryMinutes') is not None:
            require(row.get('failed') is True, 'Recovery requires an observed failed deployment')
    failed = [row for row in deploys if row.get('failed') is True]
    days = (end - start).total_seconds() / 86400
    return {
        'start': data['start'], 'end': data['end'], 'source': data['source'], 'windowDays': days,
        'lastObservedAt': last_observed.isoformat(),
        'workComplete': data['workComplete'], 'deploymentsComplete': data['deploymentsComplete'],
        'workCount': len(work), 'outcomes': {k: outcomes[k] for k in OUTCOMES},
        'unknownFailureClassification': sum(row.get('hadFailure') is None for row in work),
        'metrics': metrics, 'deploymentCount': len(deploys),
        'completedWorkPerDay': outcomes['completed'] / days if data['workComplete'] else None,
        'deploymentsPerDay': len(deploys) / days if data['deploymentsComplete'] else None,
        'leadMinutes': distribution(deploys, 'leadMinutes'),
        'recoveryMinutes': distribution(failed, 'recoveryMinutes'),
        'changeFailure': rate(len(failed), sum(row.get('failed') is not None for row in deploys)),
        'deploymentRework': rate(sum(row.get('rework') is True for row in deploys),
                                 sum(row.get('rework') is not None for row in deploys)),
    }


def compare(group, cutoff, seen):
    result = {'service': group['service'], 'changeType': group['changeType'], 'checks': {}, 'changes': {},
              'observedRegressions': [],
              'blockers': [], 'agreement': group.get('agreement')}
    blockers = result['blockers']
    for phase in ('baseline', 'pilot'):
        data = group.get(phase)
        result[phase] = window(data, cutoff, seen) if data is not None else None
    baseline, pilot = result['baseline'], result['pilot']
    if not baseline or not pilot:
        blockers.append('missing matched baseline or pilot window')
        return result
    require(timestamp(baseline['end']) <= timestamp(pilot['start']), 'Matched windows overlap or run backwards')
    for metric, statistic in (('completedWorkPerDay', None), ('deploymentsPerDay', None),
                              ('leadMinutes', 'p50'), ('changeFailure', 'percent'),
                              ('recoveryMinutes', 'p50'), ('deploymentRework', 'percent')):
        before, after = (phase[metric][statistic] if statistic else phase[metric] for phase in (baseline, pilot))
        result['changes'][metric] = {'baseline': before, 'pilot': after,
                                     'difference': after - before if None not in (before, after) else None}
        if None not in (before, after) and before != after:
            higher_is_better = metric in ('completedWorkPerDay', 'deploymentsPerDay')
            if (after < before) == higher_is_better:
                result['observedRegressions'].append(metric)
    agreement = group.get('agreement')
    if not agreement or not named(agreement.get('owner')) or not named(agreement.get('source')):
        blockers.append('service owner has not recorded prospective thresholds')
        return result
    if timestamp(agreement['at']) >= timestamp(pilot['start']):
        blockers.append('threshold agreement came after or at activation')
    targets = agreement['thresholds']
    require(set(targets) == set(TARGETS), 'Supply all three agreed thresholds')
    for key, value in targets.items():
        require(number(value, key) <= 100, 'Invalid threshold percentage')
    minimum = count(agreement['minSamples'], 'minSamples')
    require(minimum >= 2, 'Select a minimum sample size of at least two')
    coverage = number(agreement['minCoveragePct'], 'minCoveragePct')
    require(0 < coverage <= 100, 'Select a minimum coverage up to 100 percent')
    for phase in (baseline, pilot):
        if not phase['workComplete'] or not phase['deploymentsComplete']:
            blockers.append('incomplete service inventory')
        if phase['unknownFailureClassification']:
            blockers.append('unknown first-failure population')
        for name in TIMINGS:
            if name in ('prOpenToMergeMinutes', 'firstFailureMinutes'):
                continue
            measure = phase['metrics'][name]
            if measure['n'] < minimum or measure['n'] * 100 < coverage * measure['eligible']:
                blockers.append(f'low-volume or insufficient coverage for {name}')
        deployments = phase['deploymentCount']
        if deployments < minimum or any(phase[k]['denominator'] != deployments
                                        for k in ('changeFailure', 'deploymentRework')):
            blockers.append('low-volume or incomplete production outcomes')
        for name in ('leadMinutes', 'recoveryMinutes'):
            metric = phase[name]
            if metric['eligible'] and metric['n'] * 100 < coverage * metric['eligible']:
                blockers.append(f'insufficient coverage for {name}')
    pairs = [('reviewReadyReductionPct', 'reviewReadyMinutes', 'p50'),
             ('duplicateCiReductionPct', 'duplicateCiMinutes', 'mean'),
             ('firstFailureIncreasePct', 'firstFailureMinutes', 'p90')]
    for target, field, statistic in pairs:
        values = []
        for phase in (baseline, pilot):
            d = phase['metrics'][field]
            measured = d['n'] >= minimum and d['n'] * 100 >= coverage * d['eligible']
            value = d['total'] / d['n'] if measured and statistic == 'mean' else d.get(statistic)
            values.append(value if measured else None)
        before, after = values
        tested = before is not None and after is not None
        reduction = target != 'firstFailureIncreasePct'
        if reduction and before == 0:
            tested = False
        def grade(percent):
            if not tested:
                return 'unknown'
            limit = before * (100 - percent if reduction else 100 + percent)
            return 'pass' if after * 100 <= limit else 'fail'
        status = grade(targets[target])
        result['checks'][target] = {'metric': field, 'statistic': statistic, 'baseline': before,
                                    'pilot': after, 'thresholdPct': targets[target], 'status': status,
                                    'proposedStatus': grade(TARGETS[target])}
        if status != 'pass':
            blockers.append(f'{target} {status}')
    result['blockers'] = sorted(set(blockers))
    return result


def cohort(size, data, cutoff, previous):
    seen = set()
    groups = data.get('groups', [])
    keys = [(row['service'], row['changeType']) for row in groups]
    require(all(named(service) and named(change) for service, change in keys)
            and len(set(keys)) == len(keys), 'Duplicate or invalid service/change type')
    comparisons = [compare(group, cutoff, seen) for group in groups]
    blockers = set(reason for group in comparisons for reason in group['blockers'])
    if not comparisons:
        blockers.add('no matched service groups')
    protocol = data.get('protocol') or {}
    planned = protocol.get('groups', [])
    planned_keys = [(g['service'], g['changeType']) for g in planned]
    if not planned or len(set(planned_keys)) != len(planned_keys) or set(planned_keys) != set(keys):
        blockers.add('service/change population does not match the registered plan')
    starts = [timestamp(g['pilot']['start']) for g in comparisons if g['pilot']]
    ends = [timestamp(g[phase]['lastObservedAt']) for g in comparisons
            for phase in ('baseline', 'pilot') if g[phase]]
    if (not named(protocol.get('owner')) or not named(protocol.get('source')) or not protocol.get('at')
            or (starts and timestamp(protocol['at']) >= min(starts))):
        blockers.add('missing prospective cohort owner and protocol')
    participants = unique(data.get('participants', []), 'participant IDs')
    if len(participants) != size or not named(data.get('rosterSource')):
        blockers.add('actual cohort roster unverified')
    expected = unique(protocol.get('seeds', []), 'planned seed IDs')
    seeds = data.get('seeds', [])
    actual = unique([s['id'] for s in seeds], 'observed seed IDs')
    for seed in seeds:
        require(type(seed['accepted']) is bool and named(seed['source']), 'Supply each seed rejection receipt')
    false_acceptances = sum(s['accepted'] for s in seeds)
    if not expected or actual != expected or false_acceptances:
        blockers.add('seeded negatives incomplete or falsely accepted')
    audit = data.get('writeAudit') or {}
    verified = count(audit.get('checkedOperations', 0), 'checkedOperations')
    duplicates = audit.get('duplicateWrites')
    if duplicates is not None:
        count(duplicates, 'duplicateWrites')
    if not verified or duplicates != 0 or audit.get('complete') is not True or not named(audit.get('source')):
        blockers.add('duplicate write audit incomplete or failed')
    for record in [*seeds, audit]:
        if 'observedAt' not in record:
            blockers.add('dated seed and write audit observations required')
            continue
        observed_at = timestamp(record['observedAt'])
        if not starts or observed_at < min(starts) or observed_at > cutoff:
            blockers.add('control observation outside the measured cohort')
        ends.append(observed_at)
    if size != 5 and (not previous or (starts and previous > min(starts))):
        blockers.add('previous cohort expansion was not approved before activation')
    evidence = {k: v for k, v in data.items() if k != 'decision'}
    digest = sha256(json.dumps(evidence, sort_keys=True, separators=(',', ':'),
                                allow_nan=False).encode()).hexdigest()
    decision = data.get('decision')
    approved = None
    if decision is not None:
        require(decision['choice'] in ('expand', 'hold', 'stop'), 'Invalid owner decision')
        at = timestamp(decision['at'])
        if (not named(decision.get('source')) or not named(decision.get('owner'))
                or decision['owner'] != protocol.get('owner') or decision.get('digest') != digest
                or not ends or at < max(ends) or at > cutoff):
            blockers.add('owner decision does not cover this evidence and observation period')
        elif decision['choice'] != 'expand':
            blockers.add('owner selected ' + decision['choice'])
        elif not blockers:
            approved = at
    else:
        blockers.add('named pilot owner decision pending')
    return {'cohort': size, 'observedEngineers': len(participants), 'groups': comparisons,
            'seededNegatives': {'observed': len(actual), 'expected': len(expected),
                                'falseAcceptances': false_acceptances if actual else None},
            'writeAudit': {'checkedOperations': verified, 'duplicateWrites': duplicates},
            'decision': decision, 'evidenceDigest': digest, 'blockers': sorted(blockers),
            'status': 'owner-approved' if approved else 'hold'}, approved


def report(plan):
    require(type(plan['schemaVersion']) is int and plan['schemaVersion'] == 1, 'Unsupported schema version')
    cutoff = timestamp(plan['asOf'])
    require(cutoff <= datetime.now(timezone.utc), 'Reporting cutoff is in the future')
    entries = plan['cohorts']
    require(isinstance(entries, list) and all(type(c['size']) is int and c['size'] in WAVES for c in entries)
            and len({c['size'] for c in entries}) == len(entries), 'Expected unique cohorts 5, 15 or 50')
    cohorts = []
    previous = None
    for size in WAVES:
        data = next((c for c in entries if c['size'] == size), {})
        summary, previous = cohort(size, data, cutoff, previous)
        cohorts.append(summary)
    return {'schemaVersion': 1, 'asOf': plan['asOf'], 'readOnly': True,
            'decisionAuthority': 'owner records supplied by the team', 'proposedThresholds': TARGETS, 'cohorts': cohorts}


def unique_keys(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), 'Duplicate JSON key')
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', type=Path, required=True)
    path = parser.parse_args(argv).plan
    try:
        require(path.is_absolute() and path.is_file(), 'Supply an absolute path to a JSON plan')
        with path.open('rb') as handle:
            content = handle.read(8 * 1024 * 1024 + 1)
        require(len(content) <= 8 * 1024 * 1024, 'Plan exceeds 8 MiB')
        output = report(json.loads(content, object_pairs_hook=unique_keys))
        print(json.dumps(output, allow_nan=False))
    except (KeyError, TypeError, ValueError, AttributeError, OSError, OverflowError, RecursionError) as exc:
        print(json.dumps({'error': str(exc), 'readOnly': True}), file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
