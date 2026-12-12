# Rebuilding the Pennsylvania data

Run the following from the repository root with Python 3.11 or newer, uv, Node 22.12 or newer and npm.

```sh
make setup
make data
make test
make run
```

The main explorer uses the compact [Pennsylvania snapshot](../public/pa.json) and county maps. No API key is required. The first full rebuild needs network access. The Census downloads alone total about 610 MB. The geometry and transit services add further downloads. Subsequent runs reuse verified files in `.cache/`.

## Build stages

| Command | What it produces |
| --- | --- |
| `uv run --frozen python -m dwellers.fetch` | The 2019–2023 ACS inputs, historical check, rural shares and permit proxies in `data/pa-inputs.json` and `data/bps_hard_cost.json`. |
| `uv run --frozen python -m dwellers.geo` | Transit counts and land area in `data/pa-geo.json`, plus compact county and regional display maps. |
| `uv run --frozen python -m dwellers.assemble` | Validated county joins, the state reference record, Python model results and source information in `public/pa.json`. |
| `make local-data` | Tract and county subdivision estimates and tract maps in `public/local/`. Run after the county stages. |

The first three stages and `make local-data` run in order under `make data`. The two Census readers also accept `--offline` to require verified local copies. For a local release build, run `make build` **after** preparing local data so Vite includes the optional drill-downs. The live Census dialog is separate and requires a [free Census key](https://api.census.gov/data/key_signup.html).

## Replacing an input

To substitute a permit series, start with [the county reader](../dwellers/fetch.py) and [its small synthetic tests](../tests/test_fetch.py). Supply one observation per county and year, with five-digit FIPS codes, numbers of authorized units, and total valuations in dollars for all buildings and for buildings containing at least five units. Preserve the distinction between an observed zero and a missing county-year. Keep the resulting fields, units and source labels compatible with the current adapter. Update the checksums after reviewing the new files, update [provenance](../docs/DATA_PROVENANCE.md), then rerun the build and document changed results. The minimum sample size lives in [assumptions.json](../assumptions.json).

Raw data, intermediate files and local detail stay outside the source tree. Keep source revisions and validation results together. If a provider changes a pinned file, investigate the changed contents before adopting a new snapshot. The [Census manifest](../dwellers/census_sha256.json) hashes file bytes. The [map manifest](../dwellers/geo_sha256.json) hashes parsed records.

[The starter source directory](DATA_SOURCES.md) lists optional resources. [Data provenance](../docs/DATA_PROVENANCE.md) identifies every input used by this build.
