# Reproducing the December 9 prototype

The analytical comparison starts with [Chloe’s original JavaScript](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js) at commit `033019189d5db91c072a2f479b1a6229ef0a13f6`. The [original HTML](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html) supplies its defaults. The Drive update’s payment breakdown, explanatory flow and downloadable reports informed the current design. The tests retain no Census key.

## Matched inputs and comparison

The baseline column is total net change in stock. All three policy columns are **additional** homes. Values below retain three decimals for the statewide baseline and two decimals elsewhere. The policy comparison presents the current sensitivity ranges.

| Geography and version | Baseline | ADUs | Transit | Fee cut |
| --- | --- | --- | --- | --- |
| Pennsylvania, original formulas | 47,837.745 | 1,967.52 | 51,692.65 | 51,407.05 |
| Pennsylvania, current | 47,837.745 | 1,790.09 | 10,592.70 | 2,532.18 |
| Philadelphia County, original formulas | 6,390.25 | 48.92 | 9,589.68 | 6,590.59 |
| Philadelphia County, current | 6,390.25 | 48.92 | 8,138.25 | 434.88 |

The Pennsylvania baseline is 47,837.745 in both methods to three decimals.

**Reference run.** On December 12 we executed the analytical functions of the pinned JavaScript with Node, using the original form values, a stubbed initial cost fetch and the official ACS summary-file rows that correspond to the original API inputs. The original site lacked its cost JSON, so that run uses the original $225,000 fallback. No keyed browser session was needed. This is a controlled replay of formulas and data.

For the old transit calculation we used the current snapshot’s National Transit Map longitude and latitude fields, the original [us-atlas county polygons](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json), D3 containment and spherical area, and the original 1.609 km per mile conversion. This reconstructs the original procedure with a documented snapshot. An earlier live service might have returned different records. The original code counted 8,115 points in Philadelphia’s display polygon and used 367.7375 km². Its county coverage was effectively 100%. State coverage was 59.20%, weighted by single-family stock.

## Why the results differ

- **Baseline.** The exposure and annual loss calculation is unchanged. The new method sums unrounded county results. The linear statewide calculation agrees.
- **ADUs.** Separate county-level income, home-value and mortgage screens replace a single statewide screen. This changes the statewide result because the product of shares depends on the local distributions. The current normal curve uses higher numerical precision. An observed zero mortgage share remains zero. The original replaced it with 60%.
- **Transit.** The current model filters for rail-based major stations, groups platforms, and uses Census county land area and a more precise mile conversion. Philadelphia has 323 qualifying locations and 347.981627 km² of land. The state total includes only the extra homes supported by the 54 counties with records. Thirteen other counties retain their baseline. The source is a snapshot, and point membership near a boundary can vary with geometry.
- **Fees.** The original applied the *ratio* of feasible rent shares to all construction and returned zero with an empty denominator. The current rule uses a *difference* of shares applied to a rental opportunity pool. It uses local permit valuation proxies and separates the benchmark fee from other soft costs. All these changes matter, so the difference between versions cannot be attributed to cost alone.

## Why endpoint-only ranges failed

For the original Pennsylvania fee result, a 5% cap rate gives 48,611 additional homes and 6% gives 32,291. The default 5.5% gives 51,407, above both. At approximately 5.2364%, the old threshold crosses $2,500 and the result reaches 61,743. The revised sweep includes interior bracket crossings, lower and upper settings, and the current estimate. The Cambria County test detects a peak missed by endpoint-only evaluation even in the revised formula.

## Verification

Run `make test` from a configured checkout. The tests require no online Census session.

- [Legacy values](../tests/fixtures/legacy.json) and [original map inputs](../tests/fixtures/legacy-map.json) preserve the independent JavaScript replay. The Python legacy function reconstructs the original county-weighted transit calculation from counts and areas during the test.
- [Python tests](../tests/test_model.py) verify the reference, historical check, assumptions, bounds, county reconciliation and policy comparison. [TypeScript tests](../tests/model.test.ts) compare all statewide results and driver endpoints with the [published Python results](../public/pa.json) and edited runs with [shared fixtures](../tests/fixtures/interactive.json).
- If an intentional model change is reviewed, rebuild the analytical snapshot and run `PYTHONPATH=. uv run python tests/fixtures/generate.py` to regenerate interactive examples. Review changed numbers and documentation together. Retain the original legacy fixtures to preserve an independent comparison.
