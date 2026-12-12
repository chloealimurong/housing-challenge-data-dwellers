"""Prepare optional county-subdivision and tract drill-downs from the same 2023 ACS.

These local estimates never enter statewide totals. The browser supplies the
county-level BPS cost and other county-only context when it loads a file.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .fetch import BULK, CACHE, GEOGRAPHY, ROOT, acs_files, acs_rows, download, write_json

OUTPUT = ROOT / "public" / "local"
# Summary level 060 is a county subdivision. 140 is a census tract.
PREFIXES = (b"0600000US42", b"1400000US42")


def local_names(path: Path):
    """Use published names, including township/borough labels and tract decimals."""
    names = {}
    with path.open("rb") as file:
        fields = next(file).decode("utf-8-sig").strip().split("|")
        i, j = fields.index("GEO_ID"), fields.index("NAME")
        for line in file:
            if not line.startswith((b"ACSSF|PA|060|00|", b"ACSSF|PA|140|00|")):
                continue
            cells = line.split(b"|")
            geoid = cells[i].decode().split("US", 1)[1]
            label = cells[j].decode().rsplit(", ", 2)[0].removeprefix("Census ")
            if not label or geoid in names or len(geoid) not in (10, 11):
                raise ValueError(f"Invalid geography label for {geoid}")
            names[geoid] = label
    return names


def missing_inputs(row):
    """A complete local comparison requires housing stock and usable distributions."""
    missing = [field for field, value in row.items() if value is None]
    for field, label in (("units", "housing units"), ("occupiedUnits", "occupied units"),
                         ("rent", "cash rent observations"), ("income", "owner income observations")):
        value = row[field]
        if value is not None and not (sum(value) if isinstance(value, list) else value):
            missing.append(label)
    return missing


def group_areas(rows, names):
    if rows.keys() != names.keys():
        raise ValueError("Local ACS estimates and geography labels do not match")
    counties = defaultdict(lambda: {"tracts": [], "places": []})
    for geoid in sorted(rows):
        row = dict(geoid=geoid, name=names[geoid], **rows[geoid])
        missing = missing_inputs(row)
        if missing:
            row.update(unavailable=True, missing=missing)
        key = "tracts" if len(geoid) == 11 else "places"
        counties[geoid[:5]][key].append(row)
    for group in counties.values():
        group["places"].sort(key=lambda x: x["name"])
    return counties


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    directory = CACHE / "acs"
    urls = [BULK[2023] + f for f in acs_files(2023)] + [GEOGRAPHY]
    with ThreadPoolExecutor(max_workers=4) as workers:
        files = list(workers.map(lambda url: download(url, directory, args.offline), urls))
    rows = acs_rows(directory, 2023, PREFIXES)
    counties = group_areas(rows, local_names(files[-1]))
    if len(counties) != 67 or any(not g["places"] or not g["tracts"] for g in counties.values()):
        raise ValueError("Expected tracts and subdivisions in all 67 Pennsylvania counties")
    for fips, group in counties.items():
        write_json(OUTPUT / f"{fips}.json", group)
    for key in ["tracts", "places"]:
        areas = [r for group in counties.values() for r in group[key]]
        unavailable = sum(bool(r.get("unavailable")) for r in areas)
        print(f"Prepared {len(areas)} {key}, including {unavailable} without complete inputs")


if __name__ == "__main__":
    main()
