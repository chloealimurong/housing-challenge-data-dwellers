"""National permit table: synthetic rows, plus the full table when the cache exists."""
import json
from pathlib import Path

import pytest

from dwellers import national

HEADER = "Survey,FIPS,FIPS,Region,Division,County,,1-unit,,,2-units,,,3-4 units,,,5+ units\nDate,State,County\n \n"


def line(year, state, county, name, u1, v1, u5, v5):
    return f"{year},{state},{county},1,1,{name}   ,{u1},{u1},{v1},0,0,0,0,0,0,1,{u5},{v5}\n"


def test_rule_matches_pennsylvania_logic_and_uses_the_latest_name(tmp_path):
    a, b = tmp_path / "co2023a.txt", tmp_path / "co2024a.txt"
    a.write_text(HEADER + line(2023, "09", "110", "Capitol Planning Reg", 10, 3_000_000, 15, 3_000_000)
                 + line(2023, "09", "001", "Fairfield County", 5, 2_000_000, 0, 0)
                 + line(2023, "56", "001", "Albany County", 2, 600_000, 0, 0))
    b.write_text(HEADER + line(2024, "09", "110", "Capitol Planning Region", 0, 0, 10, 2_000_000))
    table = national.national_costs(national.read_permits([a, b]), minimum=20)
    row = dict(zip(table["fields"], table["counties"]["09110"]))
    # 25 units in 5+ buildings pass the 20-unit rule: $5M / 25.
    assert row == dict(name="Capitol Planning Region", hardCost=200_000, costSource="multifamily",
                       bpsUnits=35, bpsMultifamily=25, bpsMultifamilyCost=200_000, bpsAllCost=228_571,
                       bpsStateCost=200_000)
    wyoming = dict(zip(table["fields"], table["counties"]["56001"]))
    # No 5+ permits anywhere in the state: all types locally, state value also all types.
    assert wyoming["costSource"] == "all" and wyoming["bpsStateCost"] == 300_000
    assert table["national"] == 200_000


def test_duplicate_county_year_is_rejected(tmp_path):
    a = tmp_path / "co2023a.txt"
    a.write_text(HEADER + line(2023, "42", "001", "Adams", 1, 1, 0, 0) * 2)
    with pytest.raises(ValueError, match="Duplicate"):
        national.read_permits([a])


@pytest.mark.skipif(not (national.CACHE / "bps" / "co2025a.txt").exists(), reason="run make data first")
def test_full_table_reproduces_every_pennsylvania_county():
    paths = [national.CACHE / "bps" / f"co{y}a.txt" for y in national.YEARS]
    table = national.national_costs(national.read_permits(paths), minimum=20)
    snapshot = json.loads(Path("public/pa.json").read_text())["counties"]
    for county in snapshot:
        row = dict(zip(table["fields"], table["counties"][county["fips"]]))
        assert all(row[k] == county[k] for k in table["fields"][1:]), county["fips"]
    assert len(table["states"]) == 51
