"""Merge independently fetched sources, validate joins and ship compact PA inputs."""
import json
import math
from pathlib import Path

from .model import analyze


def assemble(census, geography):
    rows = census['counties']
    geo = {r['fips']: r for r in geography['counties']}
    codes = {r['fips'] for r in rows}
    if len(rows) != 67 or len(codes) != 67 or not all(c.startswith('42') for c in codes):
        raise ValueError('Expected 67 distinct Pennsylvania counties')
    if geo.keys() != codes or len(geography['counties']) != len(rows):
        raise ValueError('County and geometry identifiers differ')
    counties = []
    for row in sorted(rows, key=lambda r:r['name']):
        full = {**row, **geo[row['fips']]}
        if not (full['units'] > 0 and full['areaKm2'] > 0 and full['hardCost'] > 0
                and len(full['income']) == 11 and len(full['rent']) == 24):
            raise ValueError(f"Invalid county inputs for {row['name']}")
        counties.append(full)
    reference = analyze(counties)
    if any(r is None or not math.isfinite(r['net']) for r in reference.values()):
        raise ValueError('A benchmark is unavailable. Keep the last complete snapshot.')
    return dict(counties=counties, statewide=census['statewide'], reference=reference,
                sources=census['sources'] + geography['sources'], lossRegion=census.get('lossRegion'))


if __name__ == '__main__':
    pa = assemble(*(json.loads(Path('data', f'pa-{key}.json').read_text())
                    for key in ['inputs', 'geo']))
    out = Path('public/pa.json')
    text = json.dumps(pa, separators=(',', ':'), allow_nan=False, ensure_ascii=False)
    out.with_suffix('.tmp').write_text(text + '\n')
    out.with_suffix('.tmp').replace(out)
    print(f"Built {out} with {len(pa['counties'])} counties and Python reference results.")
