# Data Dwellers Scenario Tool

How many homes could a place gain in five years, and how much could one housing policy change that? This web tool gives a quick, year-by-year estimate for any US state, county, or city/town.

**Live tool:** https://chloealimurong.github.io/housing-challenge-data-dwellers/
**Demo:** https://streamable.com/lz51ob
**Team:** Chloe Alimurong, Sue Jia, Gabriel Leavell, Zach Romano

## What it does

Pick a place and a policy. The tool shows net new homes over five years, compares the scenarios, and maps the results by county or census tract.

| Scenario | The question it asks |
| --- | --- |
| Baseline | What if building keeps following population growth? |
| Accessory Dwelling Units (ADUs) | What if owners who can afford it add a small second home? |
| Transit-Oriented Density | What if lots near major transit stops could hold more homes? |
| Development Fee Reduction | What if development fees fell from $50,000 to $25,000 per home? |

The ADU scenario can also test every single-family lot in Philadelphia, or a list of lots you upload.

Every assumption can be changed. Blue boxes are yours to set. Yellow boxes are filled in from public data.

## Run it on your computer

You need a free [Census API key](https://api.census.gov/data/key_signup.html) and an internet connection. To try it first, click "try it without one" under the key box. The Census allows a limited number of requests a day without a key.

1. Download or clone this repository.
2. Open a terminal in the project folder and start a local server:

   ```
   python3 -m http.server 8000
   ```

3. Go to `https://chloealimurong.github.io/housing-challenge-data-dwellers/` and paste your key.

Opening `index.html` by double-clicking won't load the files in `data/`, so use the server. Your key is saved only in your browser and is sent only to the Census API. Don't add it to the code.

## Run the tests

You need [Node](https://nodejs.org/) 20 or later. There is nothing to install.

```
bash scripts/test.sh
```

GitHub runs the same tests on every push.

## How to use it

1. Choose a state, then a county or city if you want one.
2. Choose a policy scenario.
3. Check the assumptions in step 5. Type your own numbers, or tick a ready-made choice that sets them for you.
4. Read the result, then see "What moves the result most?"
5. Click a county on the map to see its census tracts.
6. See "County rankings" for the counties with the most homes added.
7. Compare every state on the national map under "How well does the baseline work?"
8. Download a PDF report, CSV files or a map image.

"How it works" at the top of the page replays the tutorial.

## Where the data comes from

| Data | Source | How it loads |
| --- | --- | --- |
| Homes, population, rents, incomes, home values | American Community Survey, 2019–2023 (and 2014–2018 for population) | Live |
| Homes lost | American Housing Survey, 2015–2017 | Typed into `main.js` |
| Construction prices and the ADU loan rate | FRED, St. Louis Fed | `data/fred.json` |
| Philadelphia lots | OpenDataPhilly | Live |
| Apartment permit values | Census Building Permits Survey, 2021–2025 | `data/bps_hard_cost.json` |
| ADU cost (single-family permit values) | Census Building Permits Survey, 2021–2025 | `data/bps_single_family.json` |
| Transit stops | National Transit Map, US DOT | Live |
| Rural and urban counties | 2020 Census | Live |

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page and its styles |
| `main.js` | Data loading, models, map and tutorial |
| `data/fred.json` | Saved FRED numbers |
| `data/bps_hard_cost.json`, `data/bps_single_family.json` | Saved permit values |
| `R/fred.R` | Refreshes the FRED file |
| `R/bps_hard_cost.R` | Made the current apartment permit file |
| `R/supply_by_affordability_map.R` | Maps the share of each state's housing supply a low-income household can afford, for the slides |
| `R/bps_single_family.R` | Makes the single-family permit file |
| `R/bps_hard_cost_5plus.R` | Optional: makes a permit file that counts apartments only |
| `tests/`, `scripts/test.sh` | Automated tests |
| `examples/fake_lots_pittsburgh.csv` | 40 made-up lots for trying the ADU upload |
| `docs/data-dwellers-sbom.spdx.json` | Software Bill of Materials (SBOM): the libraries the page uses |
| `package.json` | Lists the libraries the page loads, so GitHub can track them |
| `docs/MODEL_AND_ASSUMPTIONS.md` | How the model works, its assumptions and limits |
| `docs/POLICY_SCENARIO_COMPARISON.md` | How the policies compare in Pennsylvania |
| `docs/DATA_PROVENANCE.md` | Data sources and licenses |
| `docs/DISCLOSURES.md` | AI tools, services and library licenses |

The R scripts need the `jsonlite` package. Run them from the project folder, for example `Rscript R/fred.R`.

The page is plain HTML, CSS and JavaScript. It uses [D3](https://d3js.org/) and TopoJSON, with nothing to install.

## What to keep in mind

- **These are rough estimates, not forecasts.** Use them to compare policies, not to set a budget or judge a single property.
- **Only the baseline is checked against real results.** The policy scenarios are not.
- **The ADU scenario is uncertain in both directions.** It uses the cost of a whole house, which is probably too high for an ADU. It also does not count the owner's current mortgage payment when testing what they can afford.
- **The baseline depends heavily on population growth.** A small change in the growth rate moves the result a lot.
- **The fee scenario counts rental homes only.** It leaves out any homes for sale that a fee cut would add.
- **Small places and tracts have wide survey error.**

See [MODEL_AND_ASSUMPTIONS.md](docs/MODEL_AND_ASSUMPTIONS.md) for the full list.

## License

The code is under the [Apache License 2.0](LICENSE). Each data source keeps its own terms, listed in [DATA_PROVENANCE.md](docs/DATA_PROVENANCE.md).
