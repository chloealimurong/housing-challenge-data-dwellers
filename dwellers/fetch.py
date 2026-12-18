"""Build Pennsylvania inputs from official Census bulk downloads, without API keys.

Run from the repository root. Keep source tables in .cache and the two derived
JSON files in data. Neither directory is part of the submission source tree.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import shutil
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

import openpyxl
import polars as pl

from .model import loss_mix, relative_risk

ROOT = Path(__file__).resolve().parents[1]
CACHE, DATA = ROOT / ".cache", ROOT / "data"
HASHES = json.loads(Path(__file__).with_name("census_sha256.json").read_text())
CENSUS = "https://www2.census.gov"
ACS = f"{CENSUS}/programs-surveys/acs/summary_file"
BULK = {2018: f"{ACS}/2018/prototype/5YRData/", 2023: f"{ACS}/2023/table-based-SF/data/5YRData/"}
GEOGRAPHY = f"{ACS}/2023/table-based-SF/documentation/Geos20235YR.txt"
BPS = f"{CENSUS}/econ/bps/County/"
RURAL = f"{CENSUS}/geo/docs/reference/ua/2020_UA_COUNTY.xlsx"
PEP = f"{CENSUS}/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv"
YEARS = range(2021, 2026)

# Estimate column numbers. The 2018 prototype and 2023 files use different headers.
TABLES = {
    "b25001": {"units": 1},
    "b25034": {"built2020": 2, "ageMix": range(2, 12)},
    "b25076": {"p25": 1},
    "b25077": {"p50": 1},
    "b25078": {"p75": 1},
    "b25081": {"ownUnits": 1, "withMort": 2},
    "b25032": {"occupiedUnits": 1, "ownDet": 3, "ownAtt": 4, "renterUnits": 13},
    "b25024": {"sfDet": 2, "sfAtt": 3, "typeMix": range(2, 12)},
    "b25118": {"income": range(3, 14)},
    "b25056": {"rent": range(3, 27)},
}
HISTORICAL = {"b25001": {"oldUnits": 1}, "b25034": {"oldBuilt": 2}}


def pin(name: str, digest: str):
    """Record a first download of a new source. Review the release, then commit the manifest."""
    manifest = Path(__file__).with_name("census_sha256.json")
    HASHES[name] = digest
    manifest.write_text(json.dumps(HASHES, indent=2) + "\n")
    print(f"Pinned {name} {digest}", flush=True)


def download(url: str, directory: Path, offline: bool = False) -> Path:
    """Verify both cached and new files. Never accept a partial or revised release.

    A file missing from the manifest is refused unless DWELLERS_PIN=1, which
    records its digest once. Pinned files are never re-pinned.
    """
    path = directory / url.rsplit("/", 1)[1]
    expected = HASHES.get(path.name)
    if expected is None and os.environ.get("DWELLERS_PIN") != "1":
        raise ValueError(f"No pinned digest for {path.name}. Run once with DWELLERS_PIN=1, review, commit.")

    def digest(file: Path) -> str:
        with file.open("rb") as src:
            return hashlib.file_digest(src, "sha256").hexdigest()

    def verified(file: Path) -> bool:
        return expected is None or digest(file) == expected

    if path.exists() and expected is not None and verified(path):
        return path
    if offline:
        raise ValueError(f"Missing or invalid cached file: {path}")
    directory.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".part")
    print(f"Fetching {path.name}", flush=True)
    try:
        for attempt in range(3):
            try:
                with urlopen(url, timeout=120) as response, temp.open("wb") as out:
                    shutil.copyfileobj(response, out, 1024 * 1024)
                break
            except OSError:
                if attempt == 2:
                    raise
                time.sleep(2**attempt)
        if not verified(temp):
            raise ValueError(f"Checksum mismatch for {url}. Review the release before updating the manifest.")
        if expected is None:
            pin(path.name, digest(temp))
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
    return path


def source(name, url, vintage, notes, files, accessed="2026-12-12"):
    """Access date refers to the pinned bytes used for the challenge snapshot."""
    return dict(name=name, url=url, vintage=vintage, accessed=accessed,
                terms="U.S. Census Bureau, public domain federal data", notes=notes,
                sha256={file: HASHES[file] for file in files})


def acs_files(year):
    tables = HISTORICAL if year == 2018 else TABLES
    return [f"acsdt5y{year}-{table}.dat" for table in tables]


def acquire(cache: Path, offline=False):
    files = [(BULK[y] + f, cache / "acs") for y in BULK for f in acs_files(y)]
    files += [(BPS + f"co{y}a.txt", cache / "bps") for y in YEARS]
    files.append((RURAL, cache / "census"))
    files.append((PEP, cache / "census"))
    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(lambda task: download(*task, offline=offline), files))


def acs_rows(directory: Path, year: int, prefixes: tuple[bytes, ...]):
    """Stream national tables once each. Keep only requested geographies.

    Census suppression codes are not numeric estimates. Preserve observed zero
    and mark an entire bracket distribution missing if any bracket is absent.
    """
    tables = HISTORICAL if year == 2018 else TABLES
    rows = {}
    for table, fields in tables.items():
        file = directory / f"acsdt5y{year}-{table}.dat"
        seen = set()
        with file.open("rb") as stream:
            header = stream.readline().decode().strip().split("|")

            def index(n):
                suffix = f"{n:03}E" if year == 2018 else f"E{n:03}"
                return header.index(f"{table.upper()}_{suffix}")

            indices = {key: [index(i) for i in ns] if isinstance(ns, range) else [index(ns)]
                       for key, ns in fields.items()}
            for line in stream:
                if not line.startswith(prefixes):
                    continue
                cells = line.rstrip(b"\r\n").split(b"|")
                fips = cells[0].decode().split("US", 1)[1]
                if fips in seen:
                    raise ValueError(f"Duplicate geography {fips} in {file.name}")
                seen.add(fips)
                row = rows.setdefault(fips, {})
                for key, columns in indices.items():
                    values = [int(cells[i]) if cells[i].isdigit() else None for i in columns]
                    row[key] = values[0] if len(values) == 1 else (None if None in values else values)
    keys = [key for fields in tables.values() for key in fields]
    for row in rows.values():
        for key in keys:
            row.setdefault(key, None)
    return rows


def rural_shares(path: Path):
    """Equivalent of the 2020 Census rural and total population counts by county."""
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    counties = {}
    try:
        rows = book["2020_UA_COUNTY"].values
        header = next(rows)
        for row in rows:
            if row[0] is None:  # The published worksheet has ~1M trailing blank rows.
                break
            if row[0] != "42":
                continue
            fips = row[0] + str(row[1]).zfill(3)
            total, rural = row[header.index("POP_COU")], row[header.index("POP_RUR")]
            if fips in counties or not total or not 0 <= rural <= total:
                raise ValueError(f"Invalid county population for {fips}")
            counties[fips] = (total, rural)
    finally:
        book.close()
    if not counties:
        raise ValueError("No Pennsylvania population rows")
    counties["42"] = tuple(map(sum, zip(*counties.values())))
    return {fips: rural / total for fips, (total, rural) in counties.items()}


def population(path: Path) -> dict[str, tuple[int, int, int]]:
    """Census population estimates for July 2020, 2023 and 2025, by county FIPS."""
    years = (2020, 2023, 2025)
    result = {}
    with path.open(newline="", encoding="latin-1") as file:
        for row in csv.DictReader(file):
            if row["SUMLEV"].strip().zfill(3) != "050":
                continue
            fips = row["STATE"].zfill(2) + row["COUNTY"].zfill(3)
            values = tuple(int(row[f"POPESTIMATE{y}"]) for y in years)
            if fips in result or min(values) < 0:
                raise ValueError(f"Invalid population estimate for {fips}")
            result[fips] = values
    if len(result) < 3000:
        raise ValueError("Population estimates look incomplete")
    return result


def region_mix(cache: Path, region: str, states: list[str]):
    """ACS home ages and types for a Census region: the region row, or its states summed."""
    prefixes = (f"0200000US{region}|".encode(),) + tuple(f"0400000US{s}|".encode() for s in states)
    rows = acs_rows(cache / "acs", 2023, prefixes)
    if rows.get(region, {}).get("ageMix") and rows[region].get("typeMix"):
        return rows[region]["ageMix"], rows[region]["typeMix"]
    if any(not rows.get(s, {}).get("ageMix") or not rows[s].get("typeMix") for s in states):
        raise ValueError(f"Missing ACS home age or type rows for region {region}")
    return ([sum(x) for x in zip(*(rows[s]["ageMix"] for s in states))],
            [sum(x) for x in zip(*(rows[s]["typeMix"] for s in states))])


def permit_totals(paths):
    """Pool valuations and permitted units separately before dividing.

    Each annual county file starts with two header lines and a spacer. Each
    building size has three columns. Read the unit and dollar totals, skipping
    building counts and the second, reported-only set of columns.
    """
    annual = []
    for path in paths:
        frame = pl.read_csv(path, has_header=False, skip_rows=3, infer_schema=False,
                            columns=[0, 1, 2, 5, 7, 8, 10, 11, 13, 14, 16, 17])
        frame.columns = ["year", "state", "county", "name", "u1", "v1", "u2", "v2",
                         "u34", "v34", "u5", "v5"]
        annual.append(frame)
    frame = pl.concat(annual).with_columns(
        (pl.col("state") + pl.col("county")).alias("fips"),
        pl.col("^([uv][0-9]+)$").cast(pl.Int64),
    )
    if frame.select("fips", "year").is_duplicated().any():
        raise ValueError("Duplicate county/year in permit data")
    pa = frame.filter(pl.col("state") == "42")
    if pa.height != len(annual) * pa["fips"].n_unique():
        raise ValueError("Missing Pennsylvania county/year in permit data")
    grouped = pa.group_by("fips").agg(
        pl.col("name").last().str.strip_chars(),
        pl.sum_horizontal("u1", "u2", "u34", "u5").sum().alias("units"),
        pl.sum_horizontal("v1", "v2", "v34", "v5").sum().alias("dollars"),
        pl.col("u5").sum(), pl.col("v5").sum(),
    )
    totals = {r["fips"]: r for r in grouped.to_dicts()}
    totals["42"] = dict(name="Pennsylvania", **grouped.select("units", "dollars", "u5", "v5").sum().row(0, named=True))
    national = round(frame["v5"].sum() / frame["u5"].sum()) if frame["u5"].sum() else None
    return totals, national


def costs(totals, national, minimum):
    """Apply the team's five-or-more-unit threshold and preserve alternative inputs."""
    def ratio(value, count):
        return round(value / count) if count else None

    def estimates(r):
        return ratio(r["v5"], r["u5"]), ratio(r["dollars"], r["units"])

    state = totals["42"]
    state_cost = estimates(state)[0 if state["u5"] >= minimum else 1]
    result = {}
    for fips, row in totals.items():
        multi, all_types = estimates(row)
        if row["u5"] >= minimum and multi:
            cost, origin = multi, "multifamily"
        elif all_types:
            cost, origin = all_types, "all"
        elif state_cost:
            cost, origin = state_cost, "state"
        elif national:
            cost, origin = national, "national"
        else:
            raise ValueError(f"No permit cost available for {fips}")
        result[fips] = dict(name=row["name"], hardCost=cost, costSource=origin,
                            bpsUnits=row["units"], bpsMultifamily=row["u5"],
                            bpsMultifamilyCost=multi, bpsAllCost=all_types, bpsStateCost=state_cost)
    return result


def build(cache: Path, minimum: int):
    prefixes = (b"0400000US42|", b"0500000US42")
    current = acs_rows(cache / "acs", 2023, prefixes)
    old = acs_rows(cache / "acs", 2018, prefixes)
    rural = rural_shares(cache / "census" / "2020_UA_COUNTY.xlsx")
    permit_files = [f"co{y}a.txt" for y in YEARS]
    totals, national = permit_totals([cache / "bps" / f for f in permit_files])
    prices = costs(totals, national, minimum)
    people = population(cache / "census" / PEP.rsplit("/", 1)[1])
    config = json.loads((ROOT / "assumptions.json").read_text(encoding="utf-8"))
    region_codes = {"Northeast": "1", "Midwest": "2", "South": "3", "West": "4"}
    name = next(n for n, r in config["losses"]["regions"].items() if "42" in r["states"])
    region_age, region_type = region_mix(cache, region_codes[name], config["losses"]["regions"][name]["states"])
    region = loss_mix(region_age, region_type)
    if len(current) != 68 or not current.keys() == old.keys() == rural.keys() == prices.keys():
        raise ValueError("Expected Pennsylvania and all 67 matching county FIPS in every dataset")
    rows = {}
    for fips in sorted(current):
        estimates = current[fips] | old[fips]
        if None in estimates.values():
            raise ValueError(f"Missing ACS input at {fips}. Check source coverage.")
        age, kind = estimates["ageMix"], estimates["typeMix"]
        pop = people.get(fips) if len(fips) == 5 else tuple(map(sum, zip(*(v for k, v in people.items() if k[:2] == "42"))))
        if pop is None:
            raise ValueError(f"No population estimate for {fips}")
        rows[fips] = dict(fips=fips, ruralShare=rural[fips], **estimates, **prices[fips],
                          lossRisk=relative_risk(loss_mix(age, kind), region),
                          pop2020=pop[0], pop2023=pop[1], pop2025=pop[2])
    sources = [
        source("American Community Survey", BULK[2023], "2019–2023",
               "Five-year estimates of housing, structure, ownership, income, value and contract rent. "
               "Only cash rents enter the distribution. Small samples can be noisy.", acs_files(2023)),
        source("ACS geography labels", GEOGRAPHY, "2019–2023",
               "Published names of tracts and county subdivisions for local detail only.", ["Geos20235YR.txt"]),
        source("Historical American Community Survey", BULK[2018], "2014–2018",
               "Five-year housing stock and homes built since 2014 for the baseline check.", acs_files(2018)),
        source("Census county urban and rural population", RURAL, "2020 Census",
               "Rural population divided by total population for each county.", ["2020_UA_COUNTY.xlsx"]),
        source("Census population estimates", PEP, "Vintage 2025",
               "July 1 resident population for 2020, 2023 and 2025, for the population-based growth step.",
               [PEP.rsplit("/", 1)[1]], accessed="2026-12-18"),
        source("American Housing Survey, Components of Inventory Change", config["losses"]["source"], "2015–2017",
               "Regional net loss rates and loss rates by home age and type, typed into assumptions.json.", []),
        source("Building Permits Survey", BPS, "2021–2025",
               f"Permit value per unit for buildings with five or more homes if at least {minimum} "
               "units qualify. Otherwise use all building types, then state or national data. "
               "Pooled nominal valuations can differ from actual costs.", permit_files),
    ]
    mapping = {fips: row["hardCost"] for fips, row in rows.items()} | {"US": national}
    return dict(statewide=rows.pop("42"), counties=list(rows.values()), sources=sources,
                lossRegion=dict(name=name, ageMix=region_age, typeMix=region_type)), mapping


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n",
                    encoding="utf-8")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Require a verified local cache")
    args = parser.parse_args()
    acquire(CACHE, args.offline)
    config = json.loads((ROOT / "assumptions.json").read_text(encoding="utf-8"))
    result, mapping = build(CACHE, config["constants"]["bpsMinimum"]["value"])
    write_json(DATA / "pa-inputs.json", result)
    write_json(DATA / "bps_hard_cost.json", mapping)
    print(f"Prepared {len(result['counties'])} counties and Pennsylvania statewide reference inputs")


if __name__ == "__main__":
    main()
