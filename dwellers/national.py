"""Build the national permit-cost table that lets the explorer run in any state.

The live explorer requests every American Community Survey input with the
user's own Census key. Permit valuations have no keyed API, so this script
pools the same five annual Building Permits Survey county files used for
Pennsylvania and applies the same team rule to every state. Run from the
repository root after `make data` or with `--offline` against a verified cache.

Counties appear under the code each annual file uses. Connecticut reports its
planning regions from 2023 and Alaska reports Chugach instead of Valdez-Cordova,
so those areas pool only the years that match the 2023 ACS geography. Counties
that never appear in a file fall back to the state estimate in the browser.
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

from .fetch import BPS, CACHE, HASHES, PEP, ROOT, YEARS, download, population, source, write_json

OUTPUT = ROOT / "public" / "national-costs.json"
PEOPLE = ROOT / "public" / "national-population.json"
FIELDS = ["name", "hardCost", "costSource", "bpsUnits", "bpsMultifamily",
          "bpsMultifamilyCost", "bpsAllCost", "bpsStateCost"]
# Column positions in each annual county file: year, state, county, name, then
# units and value for 1-unit, 2-unit, 3-4 unit and 5+ unit buildings.
COLUMNS = dict(year=0, state=1, county=2, name=5, u1=7, v1=8, u2=10, v2=11, u34=13, v34=14, u5=16, v5=17)


def read_permits(paths: list[Path]) -> list[dict]:
    rows, seen = [], set()
    for path in paths:
        with path.open(newline="", encoding="latin-1") as file:
            for i, cells in enumerate(csv.reader(file)):
                if i < 3 or not cells or not cells[0].strip():
                    continue  # two header lines and a spacer
                row = {k: cells[j].strip() for k, j in COLUMNS.items()}
                key = (row["state"] + row["county"], row["year"])
                if key in seen:
                    raise ValueError(f"Duplicate county/year {key} in permit data")
                seen.add(key)
                for k in ("u1", "v1", "u2", "v2", "u34", "v34", "u5", "v5"):
                    row[k] = int(row[k])
                rows.append(row)
    if not rows:
        raise ValueError("No permit rows")
    return rows


def _ratio(value, count):
    return round(value / count) if count else None


def national_costs(rows: list[dict], minimum: int) -> dict:
    """Mirror fetch.costs for every state. Pool valuations and units before dividing."""
    totals = defaultdict(lambda: dict(units=0, dollars=0, u5=0, v5=0, name=""))
    for r in sorted(rows, key=lambda r: r["year"]):
        t = totals[r["state"] + r["county"]]
        t["name"] = r["name"]  # the latest year's label
        t["units"] += r["u1"] + r["u2"] + r["u34"] + r["u5"]
        t["dollars"] += r["v1"] + r["v2"] + r["v34"] + r["v5"]
        t["u5"] += r["u5"]
        t["v5"] += r["v5"]
    u5 = sum(t["u5"] for t in totals.values())
    national = _ratio(sum(t["v5"] for t in totals.values()), u5)
    states = defaultdict(lambda: dict(units=0, dollars=0, u5=0, v5=0))
    for fips, t in totals.items():
        for k in ("units", "dollars", "u5", "v5"):
            states[fips[:2]][k] += t[k]
    state_costs = {}
    for code, s in states.items():
        multi, all_types = _ratio(s["v5"], s["u5"]), _ratio(s["dollars"], s["units"])
        state_costs[code] = multi if s["u5"] >= minimum else all_types
    counties = {}
    for fips, t in sorted(totals.items()):
        multi, all_types = _ratio(t["v5"], t["u5"]), _ratio(t["dollars"], t["units"])
        state_cost = state_costs[fips[:2]]
        if t["u5"] >= minimum and multi:
            cost, origin = multi, "multifamily"
        elif all_types:
            cost, origin = all_types, "all"
        elif state_cost:
            cost, origin = state_cost, "state"
        elif national:
            cost, origin = national, "national"
        else:
            raise ValueError(f"No permit cost available for {fips}")
        counties[fips] = [t["name"], cost, origin, t["units"], t["u5"], multi, all_types, state_cost]
    return dict(fields=FIELDS, counties=counties, states=state_costs, national=national, minimum=minimum)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Require a verified local cache")
    args = parser.parse_args()
    files = [f"co{y}a.txt" for y in YEARS]
    paths = [download(BPS + f, CACHE / "bps", args.offline) for f in files]
    minimum = json.loads((ROOT / "assumptions.json").read_text())["constants"]["bpsMinimum"]["value"]
    table = national_costs(read_permits(paths), minimum)
    table["source"] = source(
        "Building Permits Survey", BPS, "2021–2025",
        f"National county table for live states. Same rule as Pennsylvania: permit value per unit for "
        f"buildings with five or more homes if at least {minimum} units qualify, otherwise all building "
        "types, then the state or national figure. Connecticut planning regions pool 2023–2025 only.", files)
    write_json(OUTPUT, table)
    print(f"Prepared permit costs for {len(table['counties'])} counties in {len(table['states'])} states")
    name = PEP.rsplit("/", 1)[1]
    people = population(download(PEP, CACHE / "census", args.offline))
    write_json(PEOPLE, dict(fields=["pop2020", "pop2023", "pop2025"], counties=dict(sorted(people.items())),
                            source=source("Census population estimates", PEP, "Vintage 2025",
                                          "July 1 resident population by county for 2020, 2023 and 2025.",
                                          [name], accessed="2026-12-18")))
    print(f"Prepared population estimates for {len(people)} counties")


if __name__ == "__main__":
    assert set(HASHES)  # the manifest pins every annual file
    main()
