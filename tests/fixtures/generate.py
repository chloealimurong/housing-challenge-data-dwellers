"""Refresh the editable comparison fixture with PYTHONPATH=. python tests/fixtures/generate.py."""
import json
from pathlib import Path

from dwellers.model import analyze, backtest, breakdown

here = Path(__file__).resolve().parent
pa = json.loads((here.parents[1] / 'public/pa.json').read_text())
by_fips = {r['fips']: r for r in pa['counties']}
cases = []
for fips, params in [
    (['42101'], {}),
    (['42021'], {}),  # A local maximum inside the fee sweep, away from endpoints.
    (['42025', '42023', '42101'], {'rate': 0, 'subsidy': 25000, 'lossRate': .001,
                                   'todMiles': 1, 'capRate': .052, 'rentalPoolScale': .75}),
    (['42023'], {'subsidy': 500000, 'feeCut': 0, 'uptake': 0, 'todExtra': 0}),
]:
    rows = [by_fips[key] for key in fips]
    cases.append(dict(fips=fips, params=params, results=analyze(rows, params),
                      detail=breakdown(rows[0], params), history=backtest(rows[0], params)))
(here / 'interactive.json').write_text(json.dumps(cases, indent=2, allow_nan=False) + '\n')
