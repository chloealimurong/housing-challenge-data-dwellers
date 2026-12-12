"""Analytical contract. All tests run offline against small published derivatives."""
import json
from math import isclose
from pathlib import Path
from random import Random

import pytest

from dwellers.model import (
    INCOME, RENT, analyze, backtest, breakdown, constants, defaults, exposure, legacy,
    payment, share_above, specs, transit_coverage, value_share,
)

HERE = Path(__file__).resolve().parent
PA = json.loads((HERE.parent / 'public/pa.json').read_text())
ROWS = PA['counties']
BY_ID = {r['fips']: r for r in ROWS}
PHL = BY_ID['42101']
CARBON = BY_ID['42025']


def fixture(name):
    return json.loads((HERE / 'fixtures' / (name + '.json')).read_text())


def close_nested(actual, expected):
    if isinstance(expected, dict):
        assert set(actual) == set(expected)
        for key in expected:
            close_nested(actual[key], expected[key])
    elif isinstance(expected, list):
        for a, b in zip(actual, expected, strict=True):
            close_nested(a, b)
    elif isinstance(expected, float):
        assert actual == pytest.approx(expected, abs=1e-8, rel=1e-12)
    else:
        assert actual == expected


def test_config_is_explainable():
    for v in [*specs.values(), *constants.values()]:
        assert v['low'] <= v['value'] <= v['high']
        assert v['source'].startswith('https://') and v['label'] and v['note'] and v['unit']
    assert defaults['feeCut'] * 2 == defaults['feeTotal'] == 50000
    assert specs['aduSqft']['low'] == defaults['aduSqft'] == 600
    # Keep the published input table in step with the interface and model.
    overview = (HERE.parent / 'docs/MODEL_AND_ASSUMPTIONS.md').read_text()
    for item in specs.values():
        def fmt(key):
            value, unit = item[key], item['unit']
            if unit == 'share':
                return f'{100 * value:g}%'
            if unit.startswith('$'):
                return f'${value:,.0f}{unit[1:]}'
            return f'{value:g}×' if unit == '×' else f'{value:g} {unit}'
        limits = 'Fixed' if item['low'] == item['high'] else f"{fmt('low')} to {fmt('high')}"
        assert (f"| [{item['label']}]({item['source']}) | {fmt('value')} | "
                f"{limits} | {item['note']} |") in overview


def test_baseline_exposure_and_historical_check():
    assert exposure(2023, 2020) == 1.6 and exposure(2018, 2014) == 2.5
    assert exposure(2023, 2024) == 0
    assert breakdown(dict(PHL, built2020=0))['baseline'] == -PHL['units'] * .01
    h = backtest(PA['statewide'])
    assert h['predicted'] * 5673599 == pytest.approx(36854.01)
    assert h['actual'] * 5673599 == pytest.approx(106064)
    assert h['error'] == pytest.approx(-69209.99 / 5673599)
    assert backtest(dict(PHL, oldUnits=0)) is None


def test_brackets_and_equity():
    assert share_above([3, 1], [0, 100, 200], 50) == .625
    assert share_above([3, 1], [0, 100, 200], 100) == .25
    assert share_above([3, 1], [0, 100, 200], 200) == 0
    assert share_above([0, 0], [0, 100, 200], 0) is None
    assert share_above([1, None], [0, 100, 200], 0) is None
    assert len(INCOME) == 12 and len(RENT) == 25
    assert value_share(100, 200, 400, 200) == .5
    assert value_share(100, 200, 400, 400) == pytest.approx(.25, abs=.00001)
    assert value_share(200, 200, 200, 201) == 0
    assert value_share(None, 200, 400, 200) is None


def test_financing_and_mortgage_zero():
    assert payment(1200, 0, 1) == 100
    assert payment(324000, .075, 20) == pytest.approx(2610.121947)
    free = breakdown(PHL, {'subsidy': 500000})
    assert free['payment'] == free['incomeNeeded'] == free['valueNeeded'] == 0
    assert free['able'] == free['lotOk']
    zero = breakdown(dict(PHL, withMort=0))
    assert zero['mortKnown'] and zero['pctMort'] == 0
    assert zero['valueNeeded'] == pytest.approx(324000 / .85)
    missing = breakdown(dict(PHL, withMort=None))
    assert not missing['mortKnown'] and missing['pctMort'] == .6
    assert breakdown(PHL, {'cltv': 0})['adu'] == 0


def test_transit_missing_is_distinct_from_verified_zero():
    assert transit_coverage(0, 100, .5) == 0
    assert transit_coverage(5, 0, .5) is None
    assert 0 < transit_coverage(5, 100, .5) < transit_coverage(5, 100, 1) < 1
    unknown = dict(CARBON, stops=None)
    assert analyze([unknown])['tod'] is None
    assert analyze([CARBON])['tod']['delta'] == 0
    partial = analyze([unknown, PHL])
    assert partial['tod']['covered'] == 1 and partial['tod']['total'] == 2
    assert partial['tod']['delta'] == breakdown(PHL)['tod']
    assert partial['tod']['net'] == partial['baseline']['net'] + breakdown(PHL)['tod']


def test_sparse_rents_are_bounded_and_nonzero_when_projects_cross():
    # Carbon's legacy fallback put no counts over the old threshold, but a
    # nonempty $2000–2499 bracket reaches into the new feasible rent region.
    case = dict(CARBON, hardCost=225000)
    d = breakdown(case)
    assert d['costOld'] == 275000 and d['costNew'] == 250000
    assert d['rentOld'] == pytest.approx(2597.840756)
    assert d['rentNew'] == pytest.approx(2361.673414)
    assert d['feasOld'] == 0 < d['feasNew'] and legacy(case)['fees'] == 0
    assert 0 < d['fees'] <= d['rentalPool']
    assert analyze([dict(case, rent=[])])['fees'] is None
    assert analyze([dict(case, hardCost=None)])['fees'] is None


def test_fee_range_accounts_for_interior_bracket_crossings():
    cambria = analyze([BY_ID['42021']])['fees']
    endpoints = [d[k] for d in cambria['drivers'] for k in ['low', 'high']]
    assert cambria['deltaHigh'] > max(cambria['delta'], *endpoints)
    assert cambria['deltaHigh'] == pytest.approx(.244237478)


@pytest.mark.parametrize('setting', [{'uptake': -1}, {'opex': 1}, {'dti': 0}, {'term': 0},
                                     {'feeCut': 50001}, {'lossRate': float('nan')}])
def test_invalid_settings(setting):
    with pytest.raises(ValueError):
        analyze([PHL], setting)


def test_no_reform_and_no_rows():
    assert all(v is None for v in analyze([]).values())
    assert analyze([dict(PHL, ownDet=None)])['adu'] is None
    assert analyze([dict(PHL, sfAtt=-666666666)])['tod'] is None
    run = analyze([PHL], {'uptake': 0, 'todExtra': 0, 'feeCut': 0})
    assert all(v['delta'] == 0 and v['net'] == run['baseline']['net'] for v in run.values())


def test_legacy_pa_and_philadelphia():
    # Use the original map counts, including all modes, to reconstruct the
    # weighted statewide coverage independently from the original JS result.
    old_map = fixture('legacy-map')
    old = [dict(row, legacyAreaKm2=old_map[row['fips']]['area'],
                allStops=old_map[row['fips']]['stops']) for row in ROWS]
    weighted_tod = sum(legacy(row)['tod'] for row in old)
    lots = sum(row['sfDet'] + row['sfAtt'] for row in old)
    statewide = dict(PA['statewide'], legacyCoverage=weighted_tod / (lots * .02))
    for expected in fixture('legacy'):
        row = statewide if expected['fips'] == '42' else next(r for r in old if r['fips'] == expected['fips'])
        original = legacy(row)
        for key in original:
            assert original[key] == pytest.approx(expected[key], abs=1e-7)
        for cap, key in [(.05, 'rate050'), (.06, 'rate060')]:
            assert legacy(row, cap)['fees'] == pytest.approx(expected[key], abs=1e-7)
        assert original['fees'] > max(expected['rate050'], expected['rate060'])


def test_every_statewide_quantity_reconciles():
    run = analyze(ROWS)
    close_nested(run, PA['reference'])
    assert len(BY_ID) == 67 and run['tod']['covered'] == 54
    for k, result in run.items():
        values = [breakdown(r)[k] for r in ROWS]
        assert result['covered'] == sum(x is not None for x in values)
        assert sum(v for v in values if v is not None) == pytest.approx(
            result['net'] if k == 'baseline' else result['delta'])
    assert run['baseline']['net'] == pytest.approx(47837.745)


def test_published_policy_comparison():
    def count(key, **changes):
        values = [breakdown(r, changes)[key] for r in ROWS]
        return round(sum(v for v in values if v is not None))

    assert count('tod') == 10593
    assert count('tod', todRedev=.005, todMiles=.25) == 2150
    assert count('adu', uptake=.03) == 2685
    assert count('fees') == 2532
    assert count('adu') == 1790
    for key, expected in [('bpsStateCost', 2550), ('bpsMultifamilyCost', 2547)]:
        rows = [dict(r, hardCost=r[key] or r['hardCost']) if r['costSource'] == 'all' else r for r in ROWS]
        assert round(sum(breakdown(r)['fees'] for r in rows)) == expected


@pytest.mark.parametrize('case', fixture('interactive'))
def test_interactive_fixtures(case):
    rows = [BY_ID[k] for k in case['fips']]
    close_nested(analyze(rows, case['params']), case['results'])
    close_nested(breakdown(rows[0], case['params']), case['detail'])
    close_nested(backtest(rows[0], case['params']), case['history'])


def test_intervals_bound_common_runs_and_intermediate_rates():
    rng = Random(42)
    for _ in range(30):
        rows = rng.sample(ROWS, 4)
        p = {k: rng.uniform(v['low'], v['high']) for k, v in specs.items()}
        run = analyze(rows, p)
        for key, r in run.items():
            if r is None:
                continue
            assert r['low'] <= r['net'] <= r['high']
            assert 0 <= r['deltaLow'] <= r['delta'] <= r['deltaHigh']
            assert isclose(r['net'], run['baseline']['net'] + r['delta'])
        for i in range(11):
            fee = sum(breakdown(r, dict(p, capRate=.05 + i / 1000))['fees'] for r in rows)
            assert run['fees']['deltaLow'] - 1e-8 <= fee <= run['fees']['deltaHigh'] + 1e-8
