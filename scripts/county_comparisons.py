"""Rebuild the December 2026 Pennsylvania comparison offline with Python 3.11+.

From the Data Dwellers checkout root, run
    python3 -B scripts/county_comparisons.py my-comparison.csv

Omit the destination for Pennsylvania-County-Comparisons-rebuilt.csv in the
current directory. Existing files are never overwritten. The parent directory
must exist. Use --check to verify the original CSV digest without writing.

Uses only public/pa.json, assumptions.json and dwellers/model.py from revision
299afe27bc06c2ae877b28992250109868e23f4c. No downloads or installed packages.
"""

import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import sys

EXPECTED = "30c7339c6f5990827c8dc93d981afc1758d1c7e99126145d1dab076a6877a15b"
COST = {"multifamily": "county_5plus", "all": "county_all_sizes", "state": "pa_5plus"}


def number(value, digits=8):
    return "" if value is None else f"{value:.{digits}f}".rstrip("0").rstrip(".")


def rank(value, population):
    # Competition ranks on full-precision estimates. Unknown counties sit out.
    return None if value is None else 1 + sum(x > value for x in population)


def records(counties, analyze, rent_edges):
    models = [(county, analyze([county])) for county in counties]
    limit = rent_edges.index(1000)  # ACS B25056 cells 003 through 019.
    for reform in ("adu", "tod", "fees"):
        rows = [(county, result[reform]) for county, result in models]
        gains = [r["delta"] for c, r in rows if r is not None]
        rates = [r["delta"] * 1000 / c["units"] for c, r in rows if r is not None]
        for county, result in rows:
            stock = county["units"]
            stops = county["stops"]
            status = "rail_observed" if stops else "no_qualifying_rail"
            cash = sum(county["rent"])
            below = sum(county["rent"][:limit])
            values = [result[k] if result else None for k in ("delta", "deltaLow", "deltaHigh")]
            per = [x * 1000 / stock if x is not None else None for x in values]
            yield dict(
                county_fips=county["fips"], county=county["name"], reform=reform,
                housing_units_acs_2019_23=stock, additional_homes_5y=number(values[0]),
                additional_low_5y=number(values[1]), additional_high_5y=number(values[2]),
                rank_additional=rank(values[0], gains), per_1000_homes=number(per[0]),
                per_1000_low=number(per[1]), per_1000_high=number(per[2]),
                rank_per_1000=rank(per[0], rates), ranked_counties=len(rates),
                permit_cost_source=COST[county["costSource"]],
                permit_value_per_unit_usd=county["hardCost"],
                transit_status="no_records" if stops is None else status,
                qualifying_station_locations=stops, acs_cash_rent_units=cash,
                acs_contract_rent_under_1000_units=below,
                acs_contract_rent_under_1000_pct=number(below / cash * 100, 6) if cash else "",
            )


def main():
    parser = argparse.ArgumentParser(description="Rebuild or verify Pennsylvania county comparisons.")
    parser.add_argument("destination", nargs="?", type=Path, help="new CSV path")
    parser.add_argument("--check", action="store_true", help="verify the digest without writing")
    args = parser.parse_args()
    if args.check and args.destination:
        parser.error("Use --check alone or supply a new destination.")
    snapshot = Path("public/pa.json")
    if not snapshot.is_file() or not Path("dwellers/model.py").is_file():
        parser.error("Run from the Data Dwellers checkout root.")
    sys.path.insert(0, str(Path.cwd()))
    from dwellers.model import RENT, analyze

    counties = sorted(json.loads(snapshot.read_bytes())["counties"], key=lambda c: c["fips"])
    output = list(records(counties, analyze, RENT))
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=list(output[0]), lineterminator="\r\n")
    writer.writeheader()
    writer.writerows(output)
    data = buffer.getvalue().encode("utf-8")
    digest = hashlib.sha256(data).hexdigest()
    if args.check and digest != EXPECTED:
        parser.error(f"CSV differs from December 2026. Check the source revision. SHA-256 {digest}")
    print(f"{len(output)} county-policy rows. SHA-256 {digest}")
    if not args.check:
        destination = args.destination or Path("Pennsylvania-County-Comparisons-rebuilt.csv")
        try:
            with destination.open("xb") as file:
                file.write(data)
        except OSError as error:
            parser.error(str(error))
        print(f"Wrote {destination}")


if __name__ == "__main__":
    main()
