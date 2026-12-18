# Data Dwellers · Housing Policy Explorer for any state

**Which reform could add the most homes over five years in your state, and what would change that answer?** State and local policy staff anywhere in the United States can enter a free Census API key, choose their state, compare three reforms with a continuation of current rules, change the assumptions, inspect the result county by county and tract by tract, and export a CSV, a map or a PDF policy brief. The outcome is the net change in housing units, including construction and losses. Pennsylvania opens first as the saved, tested example that needs no key.

![Pennsylvania comparison and map of estimated additional ADUs](docs/explorer.png)

## Try the comparison with the Pennsylvania example

Choose **Above baseline** to compare the additional homes for each reform. Open a row to see the calculation, its main drivers and its limits. Each band changes one assumption at a time. The reforms hold the baseline fixed. These ranges describe sensitivity and have no probability attached.

| Five-year scenario | Net change | Additional homes | Range for the additional homes |
| --- | ---: | ---: | ---: |
| Current rules | <!--pa:baseline.net-->+30,786<!--/pa--> | Reference | Baseline net range <!--pa:baseline.low-->-6,639<!--/pa--> to <!--pa:baseline.high-->68,210<!--/pa--> |
| One accessory dwelling unit (ADU) | <!--pa:adu.net-->+32,576<!--/pa--> | <!--pa:adu.delta-->+1,790<!--/pa--> | <!--pa:adu.deltaLow-->378<!--/pa-->–<!--pa:adu.deltaHigh-->9,588<!--/pa--> |
| Higher density near major transit | <!--pa:tod.net-->+41,378<!--/pa--> | <!--pa:tod.delta-->+10,593<!--/pa--> | <!--pa:tod.deltaLow-->4,300<!--/pa-->–<!--pa:tod.deltaHigh-->21,185<!--/pa--> |
| Reduce development fees by 50% | <!--pa:fees.net-->+33,318<!--/pa--> | <!--pa:fees.delta-->+2,532<!--/pa--> | <!--pa:fees.deltaLow-->973<!--/pa-->–<!--pa:fees.deltaHigh-->4,088<!--/pa--> |

The baseline includes all 67 counties. Transit gains cover the 54 counties with records. Philadelphia accounts for about 77% of that gain. Thirteen counties lack transit records and have unknown effects. The statewide sums use unrounded values. The reforms may affect the same sites, so adding their gains together risks double counting.

1. Choose transit density and **Adjust assumptions**. Move the station radius to 0.25 mile and the redevelopment rate to 0.5%. Together they lower transit additions to 2,150, leaving the fee cut first.
2. Increase ADU uptake to 3% while keeping those settings. ADUs move ahead at 2,685. Reset to restore the benchmark.
3. Examine Philadelphia’s concentration using the table. Select the fee cut in Carbon and Cameron counties to see two different substitutes for local multifamily costs.
4. Open **Baseline check** to compare the historical projection with observed growth and a no-growth alternative. Rural errors warrant particular caution. **Export report** saves settings, results, sources and ranges as CSV. The map view also exports SVG and PNG.

The [policy brief](docs/POLICY_SCENARIO_COMPARISON.md) explains what to investigate before making a decision. This is a screening exercise. It cannot establish causation, construction commitments, affordability or buildable parcels.

## Any state, with your own Census key

Choose **Any state** in the footer or the state name under the title. Pennsylvania opens the saved, tested benchmark with no key. Every other state, the District of Columbia and Puerto Rico run the same four scenarios, county rankings, maps, tract and town drill-downs, baseline check and exports with a free [Census API key](https://api.census.gov/data/key_signup.html) that stays in browser memory. **Export report** then offers the CSV, the map image and a five-page **PDF brief** for whichever state and assumptions are open: the comparison, the largest county gains and a map for each reform, and the sources. The browser's print dialog saves it as a PDF. The browser requests:

| Input | Source | Key |
| --- | --- | --- |
| Housing stock, values, incomes, rents, tenure, structure type (ACS 2019–23) for counties, tracts and county subdivisions | Census Data API | Your key |
| Baseline check stock (ACS 2014–18) and rural shares (2020 Census P2) | Census Data API | Your key |
| County and tract outlines and land area | Census TIGERweb, ACS 2023 boundaries | None |
| Rail stations (tram, subway, rail) | USDOT National Transit Map | None |
| Permit value per unit, 2021–25 | [national-costs.json](public/national-costs.json), pinned and rebuilt by `make data` | None |
| Year built and structure type for each county and its Census region (ACS 2019–23 B25034, B25024), for the local loss adjustment | Census Data API | Your key |
| County population, July 2020, 2023 and 2025 (Census estimates, Vintage 2025) | [national-population.json](public/national-population.json), pinned and rebuilt by `make data` | None |
| Regional home loss rates (American Housing Survey, 2015–2017) | [assumptions.json](assumptions.json) | None |

The live design adapts Chloe Alimurong's December 9 prototype, which first let users pick any state, county and town with their own key. Live results follow the same formulas and tests as Pennsylvania, with these differences:

- A county without a rail record in the National Transit Map counts as zero stations. Pennsylvania instead withholds those counties. Missing feeds therefore understate transit gains elsewhere.
- Counties with suppressed Census cells are left out of a reform's total and counted on screen. The baseline always covers every county.
- Connecticut's planning regions and Alaska's Chugach and Copper River areas have no 2014–18 match, so the baseline check leaves them out. Areas with no permits under the 2023 code use the state permit cost. Puerto Rico has no permit file and uses the national figure.
- Outlines are generalized to about 50 m for counties and 10 m for tracts, so a station within metres of a boundary can be assigned to the neighbouring area.
- Census can revise a release. Only the Pennsylvania snapshot is pinned by checksum.

A test feeds the Pennsylvania snapshot through the live loader with simulated Census, TIGERweb and transit responses and reproduces the saved baseline, ADU and fee results. Browser tests open a simulated Delaware and print its PDF brief. `tests/live-services.test.ts` checks the real services for Delaware when run with `LIVE_SERVICES=1` (and `CENSUS_API_KEY` for the keyed part); CI runs it without blocking the build.

## Where would you pilot a reform?

Open **County rankings** to compare total additions with additions per 1,000 existing homes. At the starting assumptions Montgomery leads in additional ADUs, while Chester leads relative to its housing stock. Select a county to see the calculation and sensitivity ranges. The [county comparison guide](docs/COUNTY_RANKINGS.md) includes a screenshot, the three policy comparisons and instructions to rebuild the brief and data.

## Run from a clean checkout

Use a POSIX shell with Make, Node.js 22.12 or newer, npm, Python 3.11 or newer and [uv](https://docs.astral.sh/uv/). The local rehearsal used Node 22.22, npm 10, Python 3.12 and uv 0.5.24. Initial setup requires internet access. No account, API key, external tile server or Java installation is required for the Pennsylvania benchmark.

| Task | Command | What happens |
| --- | --- | --- |
| Setup | `make setup` | Install locked Python and JS packages and Playwright Chromium. On minimal Linux hosts, also install Chromium system libraries with `npx playwright install-deps chromium`. |
| Run | `make run` | Open the local address printed by Vite, normally [127.0.0.1:5173](http://127.0.0.1:5173/). The checked-in county snapshot works immediately. |
| Rebuild all data | `make data` | Download and validate the public inputs, then generate all 3,446 tracts and 2,573 county subdivisions. Allow roughly 0.7 GB of downloads. Files are cached. |
| Test | `make test` | Run pytest, Vitest, strict TypeScript checks, a production build and Playwright. The three full-detail checks run after `make data`. |
| Check dependencies | `make check` | Run npm audit and verify license metadata against the locked inventory. |
| Build static site | `make build` | Serve the contents of `dist/` with a static HTTP server. Run `make data` first to include local detail. |
| Build one offline file | `make portable` | After `make data`, open `output/submission/Pennsylvania-Explorer.html` directly in a modern browser with gzip decompression support. |

For the full rehearsal use `make setup data test check`. To launch all levels on a new computer use `make setup data run`. Keep port 4198 available for the browser tests. CI runs the full data and test path and checks the rebuilt inputs against the saved snapshot. The [CodeQL workflow](.github/workflows/codeql.yml) analyzes Python and JavaScript/TypeScript separately. Repository security settings and the final GitHub SBOM require independent verification.

## Data, methods and reproducibility

- [Data provenance](docs/DATA_PROVENANCE.md) covers the ACS 2019–23 and 2014–18 surveys, 2020 Census rural shares, 2021–25 permits, the transit snapshot, geographic sources and reuse terms. Generalized shapes are for display. The county model uses Census land area. Blank or suppressed values remain unavailable.
- [Data instructions](data/README.md) explain the acquisition stages. To substitute a permit series, edit the adapter in `dwellers/fetch.py`, preserve five-digit county identifiers and valuation and unit fields, document the terms and vintage, and update verified hashes. Then rerun `make data test` and explain changed results. Keep raw inputs, local tables and generated artifacts out of Git.
- [Model and assumptions](docs/MODEL_AND_ASSUMPTIONS.md) describes equations and proxy choices. Change parameter values and bounds in [assumptions.json](assumptions.json). [Python](dwellers/model.py) produces the reference. [TypeScript](src/model.ts) recalculates in the browser. Tests check agreement on Pennsylvania, individual counties and changed settings. Review differences before refreshing the controlled fixtures with `PYTHONPATH=. uv run --frozen python tests/fixtures/generate.py`.
- [Regression notes](docs/REGRESSION.md) compare the new model with the team's December 9 prototype. The original decision workbooks, presentation and R cost reader are historical design material. The build runs entirely from the current code and documented public inputs.
- **Any state** is optional. It requests the Census inputs above directly from Census with a key supplied in the browser. The key stays in memory while the window is open and never enters files, exports or logs. Pennsylvania remains the pinned benchmark. This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

## Review and reuse

The Data Dwellers team adapted [The Turnout starter](https://github.com/theturnout/housing-challenge-starter-template) and [the team prototype](https://github.com/chloealimurong/housing-challenge-data-dwellers/tree/033019189d5db91c072a2f479b1a6229ef0a13f6). We use [Apache-2.0](LICENSE) for permissive reuse and its express patent grant. Preserve [NOTICE](NOTICE) with distributed builds. Third-party code and source data retain their own terms.

OpenAI Codex and parallel agents assisted with the review, data processing, model implementation, interface, verification and materials. The model evaluates explicit formulas without an AI service. See [disclosures](docs/DISCLOSURES.md), [dependency inventory](docs/DEPENDENCIES.md), [demo script](docs/DEMO_SCRIPT.md), [finalist guide](docs/PRESENTATION_GUIDE.md) and [submission checklist](SUBMISSION_CHECKLIST.md).
