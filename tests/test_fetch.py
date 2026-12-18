"""Small, synthetic source-format cases. These tests run with no network or cache."""
import hashlib
import io

import openpyxl
import pytest

from dwellers import fetch, local


def test_manifest_covers_each_published_input():
    files = {file for year in fetch.BULK for file in fetch.acs_files(year)}
    files.update(f"co{year}a.txt" for year in fetch.YEARS)
    files.update(["2020_UA_COUNTY.xlsx", "Geos20235YR.txt"])
    # Population estimates are pinned on first download (DWELLERS_PIN=1).
    assert files <= fetch.HASHES.keys() <= files | {fetch.PEP.rsplit("/", 1)[1]}
    assert all(len(bytes.fromhex(digest)) == 32 for digest in fetch.HASHES.values())


def test_cache_refuses_changed_inputs_and_never_installs_failed_download(tmp_path, monkeypatch):
    url = "https://www2.census.gov/test.dat"
    path = tmp_path / "test.dat"
    monkeypatch.setitem(fetch.HASHES, path.name, hashlib.sha256(b"exact").hexdigest())
    path.write_bytes(b"corruption")
    with pytest.raises(ValueError, match="invalid cached"):
        fetch.download(url, tmp_path, offline=True)
    monkeypatch.setattr(fetch, "urlopen", lambda *a, **kw: io.BytesIO(b"not the expected release"))
    with pytest.raises(ValueError, match="Checksum"):
        fetch.download(url, tmp_path)
    assert not list(tmp_path.glob("*.part"))
    assert path.read_bytes() == b"corruption"
    monkeypatch.setattr(fetch, "urlopen", lambda *a, **kw: io.BytesIO(b"exact"))
    assert fetch.download(url, tmp_path).read_bytes() == b"exact"
    assert fetch.download(url, tmp_path, offline=True) == path


def test_acs_prototype_reads_estimates_and_preserves_true_zero(tmp_path):
    for table, column, value in [("b25001", "001", "150"), ("b25034", "002", "0")]:
        (tmp_path / f"acsdt5y2018-{table}.dat").write_text(
            f"#GEO_ID|{table.upper()}_{column}M|{table.upper()}_{column}E\n"
            f"0500000US42001|9|{value}\n0500000US11001|3|18\n"
        )
    rows = fetch.acs_rows(tmp_path, 2018, (b"0500000US42",))
    assert rows == {"42001": {"oldUnits": 150, "oldBuilt": 0}}


def test_partial_census_brackets_and_suppression_are_not_zeros(tmp_path, monkeypatch):
    monkeypatch.setattr(fetch, "TABLES", {"b25056": {"rent": range(3, 5)}})
    path = tmp_path / "acsdt5y2023-b25056.dat"
    path.write_text(
        "GEO_ID|B25056_E003|B25056_E004\n"
        "0500000US42001|0|17\n0500000US42003|19|-666666666\n0500000US42005||3\n"
    )
    rows = fetch.acs_rows(tmp_path, 2023, (b"0500000US42",))
    assert rows["42001"]["rent"] == [0, 17]
    assert rows["42003"]["rent"] is None and rows["42005"]["rent"] is None
    with path.open("a") as f:
        f.write("0500000US42001|4|4\n")
    with pytest.raises(ValueError, match="Duplicate"):
        fetch.acs_rows(tmp_path, 2023, (b"0500000US42",))


def annual_file(tmp_path, year, rows):
    file = tmp_path / f"co{year}a.txt"
    with file.open("w") as out:
        out.write("Survey,FIPS\nDate,State\n \n")
        for county, single, multi, price in rows:
            # Use distinct building counts and large reported-only values to
            # catch accidental inclusion of either in total permit valuations.
            columns = [year, "42", county, 1, 2, "Example County  ",
                       single, single, single * 200000, 0, 0, 0, 0, 0, 0, 1, multi, multi * price]
            out.write(",".join(map(str, columns + [9000000] * 12)) + "\n")
    return file


def test_permit_cost_uses_ratio_of_sums_threshold_and_geographic_fallback(tmp_path):
    paths = [annual_file(tmp_path, 2021, [("001", 1, 5, 100000), ("003", 1, 19, 100000), ("005", 0, 0, 0)]),
             annual_file(tmp_path, 2022, [("001", 7, 15, 160000), ("003", 0, 0, 0), ("005", 0, 0, 0)])]
    totals, national = fetch.permit_totals(paths)
    result = fetch.costs(totals, national, 20)
    assert result["42001"]["hardCost"] == 145000
    assert result["42001"]["costSource"] == "multifamily"
    assert result["42003"]["costSource"] == "all"
    assert result["42003"]["hardCost"] == 105000
    assert result["42003"]["bpsMultifamilyCost"] == 100000
    assert result["42003"]["bpsUnits"] == 20
    assert result["42005"]["bpsAllCost"] is None
    assert result["42005"]["costSource"] == "state"
    assert result["42005"]["hardCost"] == result["42"]["hardCost"] == round(4800000 / 39)
    assert fetch.costs(totals, national, 19)["42003"]["hardCost"] == 100000


def test_national_fallback_or_no_estimate():
    no_records = dict(name="Empty", units=0, dollars=0, u5=0, v5=0)
    totals = {"42": no_records, "42001": no_records}
    row = fetch.costs(totals, 170000, 20)["42001"]
    assert (row["hardCost"], row["costSource"]) == (170000, "national")
    with pytest.raises(ValueError, match="No permit cost"):
        fetch.costs(totals, None, 20)


def test_reject_missing_and_duplicate_county_years(tmp_path):
    first = annual_file(tmp_path, 2021, [("001", 5, 0, 0), ("003", 1, 0, 0)])
    second = annual_file(tmp_path, 2022, [("003", 1, 0, 0)])
    with pytest.raises(ValueError, match="Missing"):
        fetch.permit_totals([first, second])
    with pytest.raises(ValueError, match="Duplicate"):
        fetch.permit_totals([first, first])


def test_rural_share_weights_population_and_ignores_blank_tail(tmp_path):
    path = tmp_path / "population.xlsx"
    book = openpyxl.Workbook()
    sheet = book.active
    sheet.title = "2020_UA_COUNTY"
    sheet.append(["STATE", "COUNTY", "POP_COU", "POP_RUR"])
    sheet.append(["42", "001", 100, 50])
    sheet.append(["42", "003", 900, 0])
    sheet.append(["11", "001", 200, 25])
    sheet.append([None] * 4)
    book.save(path)
    assert fetch.rural_shares(path) == {"42001": 0.5, "42003": 0, "42": 0.05}


def test_local_names_and_unavailable_rows(tmp_path):
    file = tmp_path / "geos.txt"
    file.write_text(
        "FILEID|STUSAB|SUMLEVEL|COMPONENT|GEO_ID|NAME\n"
        "ACSSF|PA|060|00|0600000US4200100116|Example borough, Adams County, Pennsylvania\n"
        "ACSSF|PA|140|00|1400000US42001030101|Census Tract 301.01, Adams County, Pennsylvania\n"
    )
    names = local.local_names(file)
    base = dict(units=50, occupiedUnits=45, income=[4], rent=[1], p25=30000)
    rows = {"4200100116": base, "42001030101": {**base, "rent": [0], "p25": None}}
    county = local.group_areas(rows, names)["42001"]
    assert county["places"] == [{"geoid": "4200100116", "name": "Example borough", **base}]
    tract = county["tracts"][0]
    assert tract["name"] == "Tract 301.01"
    assert tract["unavailable"] and set(tract["missing"]) == {"p25", "cash rent observations"}
    with pytest.raises(ValueError, match="geography labels"):
        local.group_areas(rows, {})


def test_new_sources_need_an_explicit_pin(tmp_path, monkeypatch):
    url = "https://www2.census.gov/new-release.csv"
    monkeypatch.setattr(fetch, "HASHES", {})
    monkeypatch.setattr(fetch, "urlopen", lambda *a, **kw: io.BytesIO(b"release"))
    monkeypatch.delenv("DWELLERS_PIN", raising=False)
    with pytest.raises(ValueError, match="DWELLERS_PIN"):
        fetch.download(url, tmp_path)
    pinned = {}
    monkeypatch.setattr(fetch, "pin", lambda name, digest: pinned.update({name: digest}))
    monkeypatch.setenv("DWELLERS_PIN", "1")
    assert fetch.download(url, tmp_path).read_bytes() == b"release"
    assert pinned == {"new-release.csv": hashlib.sha256(b"release").hexdigest()}


def test_population_estimates_by_county(tmp_path, monkeypatch):
    header = "SUMLEV,REGION,DIVISION,STATE,COUNTY,STNAME,CTYNAME,ESTIMATESBASE2020," + ",".join(
        f"POPESTIMATE{y}" for y in range(2020, 2026))
    rows = [header, "040,1,2,42,000,Pennsylvania,Pennsylvania,1,1,1,1,1,1,1",
            "050,1,2,42,001,Pennsylvania,Adams County,103852,103900,104500,105000,105600,106000,106400"]
    rows += [f"050,1,2,{s:02},{c:03},X,Y,1,1,1,1,1,1,1" for s in range(1, 57) if s != 42 for c in range(1, 60)]
    path = tmp_path / "pop.csv"
    path.write_text("\n".join(rows), encoding="latin-1")
    people = fetch.population(path)
    assert people["42001"] == (103900, 105600, 106400)
    assert "42000" not in people
    path.write_text("\n".join(rows[:3]), encoding="latin-1")
    with pytest.raises(ValueError, match="incomplete"):
        fetch.population(path)
