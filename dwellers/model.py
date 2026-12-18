"""Pennsylvania's five-year model. Keep full precision until presentation.

This is the analytical reference. src/model.ts mirrors the small interactive
subset. Both are checked against the same frozen inputs and Python outputs.
"""
from __future__ import annotations

import json
from math import erfc, exp, expm1, isfinite, log, log1p, pi, sqrt
from pathlib import Path

CONFIG = json.loads((Path(__file__).resolve().parents[1] / 'assumptions.json').read_text())
specs = CONFIG['specs']
constants = CONFIG['constants']
defaults = {k: spec['value'] for k, spec in specs.items()}
YEARS = constants['horizon']['value']
SCENARIOS = ('baseline', 'adu', 'tod', 'fees')
# B25118_003–013 and B25056_003–026. Only the last upper limits are assumed.
INCOME = [0, 5000, 10000, 15000, 20000, 25000, 35000, 50000, 75000,
          100000, 150000, constants['incomeTail']['value']]
RENT = [0, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650,
        700, 750, 800, 900, 1000, 1250, 1500, 2000, 2500, 3000, 3500,
        constants['rentTail']['value']]


def exposure(end_year, since_year):
    """Approximate each ACS survey year by its midpoint, with equal weights."""
    return sum(max(0, y - since_year + .5) for y in range(end_year - 4, end_year + 1)) / 5


NEW_YEARS = exposure(2023, 2020)
OLD_YEARS = exposure(2018, 2014)


def _valid(*xs):
    return all(isinstance(x, (int, float)) and isfinite(x) and x >= 0 for x in xs)


LOSSES = CONFIG['losses']
POPULATION = CONFIG['population']


def region_of(fips):
    return next((name for name, r in LOSSES['regions'].items() if fips[:2] in r['states']), None)


def regional_rate(region):
    """Net yearly loss: permanent losses minus homes added back in other ways."""
    rows = [LOSSES['regions'][region]] if region else list(LOSSES['regions'].values())
    lost = sum(r['lost'] - r['addedBack'] for r in rows)
    return lost / sum(r['stock'] for r in rows) / LOSSES['years']


AGE_RATES = [r['lost'] / r['stock'] / LOSSES['years'] for r in LOSSES['age']]
TYPE_RATES = [r['lost'] / r['stock'] / LOSSES['years'] for r in LOSSES['type']]


def loss_mix(age, type_):
    """Group ACS B25034_002–011 and B25024_002–011 like the AHS rows."""
    if not age or not type_ or len(age) != 10 or len(type_) != 10 or not _valid(*age, *type_):
        return None
    return dict(age=[age[0] + age[1], *age[2:]],
                type=[type_[0], type_[1], sum(type_[2:8]), type_[8] + type_[9]])


def _score(counts, rates):
    n = sum(counts)
    return sum(c * r for c, r in zip(counts, rates)) / n if n else None


def risk_score(mix):
    """Age and type are treated as independent, as in Chloe's tool."""
    if not mix:
        return None
    a, t = _score(mix['age'], AGE_RATES), _score(mix['type'], TYPE_RATES)
    return None if a is None or t is None else a * t


def relative_risk(county, region):
    c, r = risk_score(county), risk_score(region)
    return None if c is None or not r else c / r


def loss_rate_for(row, scale=1):
    risk = row.get('lossRisk')
    return regional_rate(region_of(row['fips'])) * (risk if _valid(risk) else 1) * scale


def population_growth(row):
    """None where either period lost residents: keep the building pace there."""
    p20, p23, p25 = (row.get(k) for k in ('pop2020', 'pop2023', 'pop2025'))
    if not _valid(p20, p23, p25) or not p20:
        return None
    per_year = (p23 - p20) / (POPULATION['recent'][1] - POPULATION['recent'][0])
    rate = (p25 / p20) ** (1 / (POPULATION['trend'][1] - POPULATION['trend'][0])) - 1
    projected = p25 * ((1 + rate) ** YEARS - 1)
    return dict(perYear=per_year, rate=rate, projected=projected) if per_year > 0 and projected > 0 else None


def share_above(counts, edges, threshold):
    """A uniform distribution within each bracket. Missing is distinct from zero."""
    if not counts or len(counts) != len(edges) - 1 or not _valid(*counts) or not sum(counts):
        return None
    above = sum(n * min(1, max(0, (hi - threshold) / (hi - lo)))
                for n, lo, hi in zip(counts, edges, edges[1:]))
    return above / sum(counts)


def payment(principal, annual_rate, term_years):
    """Fixed monthly installments, stable even at rates close to zero."""
    r, n = annual_rate / 12, term_years * 12
    return principal * r / -expm1(-n * log1p(r)) if r else principal / n


def value_share(p25, median, p75, threshold):
    """Estimate the upper tail with a log-normal fit to the ACS quartiles."""
    if threshold == 0:
        return 1.0
    if not _valid(p25, median, p75) or not 0 < p25 <= median <= p75:
        return None
    if p25 == p75:
        return float(median >= threshold)
    sigma = (log(p75) - log(p25)) / (2 * .6745)
    return .5 * erfc(log(threshold / median) / (sigma * sqrt(2)))


def transit_coverage(stops, area_km2, miles):
    """Random-placement approximation to overlapping half-mile catchments."""
    if not _valid(stops, area_km2) or not area_km2:
        return None
    return -expm1(-stops * pi * (miles * 1.609344) ** 2 / area_km2)


def _params(changes):
    p = {**defaults, **changes}
    for k, v in p.items():
        if k not in specs or not _valid(v) or (specs[k]['unit'] == 'share' and v > 1):
            raise ValueError(f'Invalid assumption {k}')
    if (not all(p[k] for k in ('term', 'dti', 'aduSqft', 'occupancy'))
            or p['opex'] >= 1 or p['feeCut'] > p['feeTotal']):
        raise ValueError('Invalid financing assumptions')
    return p


def _base(row, p):
    built = row['built2020'] / NEW_YEARS
    growth = population_growth(row)
    per_resident = built / growth['perYear'] if growth else None
    gross = per_resident * growth['projected'] if growth else YEARS * built
    rate = loss_rate_for(row, p['lossScale'])
    loss = YEARS * row['units'] * rate
    return dict(gross=gross, loss=loss, baseline=gross - loss, builtPerYear=built, lossRate=rate,
                growthMethod='population' if growth else 'pace', homesPerResident=per_resident,
                residentsPerYear=growth['perYear'] if growth else None,
                growthRate=growth['rate'] if growth else None,
                projectedResidents=growth['projected'] if growth else None)


def _adu(row, p):
    cost = p['costSqft'] * p['aduSqft']
    need = max(0, p['finShare'] * cost - p['subsidy'])
    monthly = payment(need, p['rate'], p['term'])
    income = 12 * monthly / p['dti']
    known = _valid(row['ownUnits'], row['withMort']) and row['ownUnits'] > 0 and row['withMort'] <= row['ownUnits']
    mort = row['withMort'] / row['ownUnits'] if known else constants['fallbackMortgage']['value']
    capacity = p['cltv'] - p['remBal'] * mort
    # No collateral is needed for a fully subsidized loan.
    value = 0 if not need else need / capacity if capacity > 0 else None
    equity = 0 if value is None else value_share(row['p25'], row['p50'], row['p75'], value)
    earnings = 1 if not need else share_above(row['income'], INCOME, income)
    owners = fit = None
    if _valid(row['ownDet'], row['ownAtt']):
        owners = row['ownDet'] + row['ownAtt']
        fit = row['ownDet'] * p['lotDet'] + row['ownAtt'] * p['lotAtt']
    # Equity and income are marginal estimates on different ACS tables.
    # Multiplication assumes independence, not a count of approved applicants.
    able = None if None in (fit, equity, earnings) else fit * equity * earnings
    if fit == 0:
        able = 0
    added = None if able is None else able * p['uptake']
    if not p['uptake']:
        added = 0
    return dict(owners=owners, lotOk=fit, cost=cost, need=need, payment=monthly,
                incomeNeeded=income, pctMort=mort, mortKnown=known, valueNeeded=value,
                shareValue=equity, shareIncome=earnings, able=able, adu=added)


def _tod(row, p):
    cov = transit_coverage(row['stops'], row['areaKm2'], p['todMiles'])
    lots = row['sfDet'] + row['sfAtt'] if _valid(row['sfDet'], row['sfAtt']) else None
    added = None if cov is None or lots is None else lots * cov * p['todExtra'] * p['todRedev']
    return dict(coverage=cov, lots=lots, tod=added)


def _fees(row, p):
    """Apply the newly feasible fraction to a bounded pool of rental opportunities.

    The legacy ratio divides by a potentially empty or tiny high-rent tail.
    The difference of shares has no such denominator and is bounded by one.
    """
    hard = row['hardCost'] * p['hardScale'] if _valid(row['hardCost']) and row['hardCost'] else None
    before = None if hard is None else hard + p['softCost'] + p['feeTotal']
    after = None if before is None else before - p['feeCut']
    factor = (p['capRate'] + p['spread']) / (12 * p['occupancy'] * (1 - p['opex']))
    old = None if before is None else before * factor
    new = None if after is None else after * factor
    a = None if old is None else share_above(row['rent'], RENT, old)
    b = None if new is None else share_above(row['rent'], RENT, new)
    pool = None
    if (_valid(row['occupiedUnits'], row['renterUnits'])
            and row['occupiedUnits'] > 0 and row['renterUnits'] <= row['occupiedUnits']):
        pool = _base(row, p)['gross'] * row['renterUnits'] / row['occupiedUnits'] * p['rentalPoolScale']
    added = None if None in (pool, a, b) else pool * max(0, b - a)
    if not p['feeCut'] or pool == 0:
        added = 0
    return dict(hard=hard, costOld=before, costNew=after, rentOld=old, rentNew=new,
                feasOld=a, feasNew=b, rentalPool=pool, fees=added)


PARTS = {'baseline': _base, 'adu': _adu, 'tod': _tod, 'fees': _fees}


def breakdown(row, params=defaults):
    """One county, with unrounded intermediate quantities for the explainer."""
    p = _params(params)
    return {k: v for part in PARTS.values() for k, v in part(row, p).items()}


def backtest(row, params=defaults):
    """Growth rates as fractions. Use the 2014–18 survey's own exposure."""
    if not _valid(row['oldUnits'], row['oldBuilt'], row['units']) or not row['oldUnits']:
        return None
    # Checks the building pace and loss rate, not the population step.
    rate = loss_rate_for(row, _params(params)['lossScale'])
    predicted = YEARS * (row['oldBuilt'] / OLD_YEARS / row['oldUnits'] - rate)
    actual = (row['units'] - row['oldUnits']) / row['oldUnits']
    return dict(predicted=predicted, actual=actual, error=predicted - actual)


def _fee_knots(rows, p, key, lo, hi):
    """Exact interior breakpoints of each one-input fee sweep.

    Rent thresholds are affine in cost and yield, reciprocal in occupancy
    and retained income. Between bracket crossings the total is monotone,
    so testing only the two endpoints could miss an interior peak.
    """
    knots = set()
    gross_factor = 12 * p['occupancy'] * (1 - p['opex'])
    required = p['capRate'] + p['spread']
    for row in rows:
        if not row['hardCost']:
            continue
        for cut in (0, p['feeCut']):
            fixed = p['softCost'] + p['feeTotal'] - cut
            cost = row['hardCost'] * p['hardScale'] + fixed
            if not cost:
                continue
            for edge in RENT[1:]:
                if key in ('capRate', 'spread'):
                    x = edge * gross_factor / cost - (p['spread'] if key == 'capRate' else p['capRate'])
                elif key == 'occupancy':
                    x = required * cost / (12 * edge * (1 - p['opex']))
                elif key == 'opex':
                    x = 1 - required * cost / (12 * edge * p['occupancy'])
                elif key == 'hardScale' and required:
                    x = (edge * gross_factor / required - fixed) / row['hardCost']
                elif key == 'softCost' and required:
                    x = edge * gross_factor / required - cost + p['softCost']
                else:
                    continue
                if lo < x < hi:
                    knots.add(x)
    return sorted(knots)


def _total(rows, p, scenario):
    """Never drop unsupported counties silently or sum county-specific extremes."""
    values = [PARTS[scenario](row, p)[scenario] for row in rows]
    return None if None in values else sum(values)


def analyze(rows, params=defaults):
    """One-at-a-time stresses against an unchanged central baseline.

    Drivers show the result at the lower and upper setting, in that order.
    Policy intervals hold the baseline fixed. The baseline has its own band.
    """
    p = _params(params)
    if not rows or any(not _valid(r['units'], r['built2020']) for r in rows):
        return dict.fromkeys(SCENARIOS)
    base = _total(rows, p, 'baseline')
    results = {}
    for scenario in SCENARIOS:
        # Transit is an explicitly partial subtotal, with no imputation for
        # counties outside the observed network. Keep their baseline intact.
        # Reforms elsewhere add only counties whose Census inputs support the
        # estimate. The result reports covered and total counties, never silently.
        if scenario == 'tod':
            subset = [r for r in rows if r['stops'] is not None]
        elif scenario == 'baseline':
            subset = rows
        else:
            subset = [r for r in rows if PARTS[scenario](r, p)[scenario] is not None]
        center = _total(subset, p, scenario) if subset else None
        if center is None:
            results[scenario] = None
            continue
        values = [center]
        drivers = []
        for key, spec in specs.items():
            lo, hi = spec['low'], spec['high']
            if spec['scope'] != scenario or lo == hi:
                continue
            samples = [lo, hi]
            if scenario == 'fees':
                samples.extend(_fee_knots(rows, p, key, lo, hi))
            outcomes = [_total(subset, {**p, key: x}, scenario) for x in samples]
            if None in outcomes:
                continue
            values.extend(outcomes)
            drivers.append(dict(key=key, low=outcomes[0], high=outcomes[1]))
        drivers.sort(key=lambda d: -abs(d['high'] - d['low']))
        baseline = scenario == 'baseline'
        offset = 0 if baseline else base
        results[scenario] = dict(net=offset + center, low=offset + min(values), high=offset + max(values),
                                 delta=0 if baseline else center, deltaLow=0 if baseline else min(values),
                                 deltaHigh=0 if baseline else max(values), drivers=drivers,
                                 covered=len(subset), total=len(rows))
    return results


def _legacy_equity(row, threshold):
    """Copy the polynomial approximation in Chloe's main.js, lines 125–131.

    This deliberately retains its small numerical error for the legacy test.
    Use the standard library erfc in the current model.
    """
    sigma = (log(row['p75']) - log(row['p25'])) / (2 * .6745)
    z = (log(threshold) - log(row['p50'])) / sigma
    t = 1 / (1 + .3275911 * abs(z) / sqrt(2))
    poly = t * (.254829592 + t * (-.284496736 + t * (1.421413741 +
                t * (-1.453152027 + t * 1.061405429))))
    tail = .5 * poly * exp(-z * z / 2)
    return tail if z >= 0 else 1 - tail


def legacy(row, cap_rate=None):
    """Frozen original state-row formulas for regression checks only.

    The count of all transit records and the old map's area must both be
    supplied to reproduce original TOD. A state instead needs the lot-weighted
    county coverage. Absent that historical snapshot, report it as unavailable.
    """
    p = defaults
    # The original tool: recent building pace and a flat 0.2% yearly loss.
    gross = YEARS * row['built2020'] / NEW_YEARS
    base = dict(gross=gross, baseline=gross - YEARS * row['units'] * .002)
    inputs = dict(row, hardCost=constants['legacyHard']['value'])
    f = _fees(inputs, dict(p, capRate=p['capRate'] if cap_rate is None else cap_rate))
    share = f['feasOld']
    fee_delta = base['gross'] * (f['feasNew'] / share - 1) if share else 0
    # Preserve the original zero-to-60% substitution only in this diagnostic.
    if not row['withMort']:
        inputs['withMort'] = None
    a = _adu(inputs, p)
    adu = a['lotOk'] * _legacy_equity(inputs, a['valueNeeded']) * a['shareIncome'] * p['uptake']
    coverage = row.get('legacyCoverage')
    if coverage is None and row.get('legacyAreaKm2') and row.get('allStops') is not None:
        coverage = -expm1(-row['allStops'] * pi * (p['todMiles'] * 1.609) ** 2 / row['legacyAreaKm2'])
    tod = None if coverage is None else (row['sfDet'] + row['sfAtt']) * coverage * p['todExtra'] * p['todRedev']
    return dict(baseline=base['baseline'], adu=adu, fees=fee_delta, tod=tod)
