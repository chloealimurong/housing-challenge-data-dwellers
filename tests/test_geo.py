"""Test geographic joins offline and reconcile the full maps after make data."""
import json
import os

import pytest

from dwellers import geo, tracts


def rectangle(w, s, e, n):
    return [[w, s], [e, s], [e, n], [w, n], [w, s]]


def feature(code, ring, land=1_000_000):
    return dict(properties=dict(GEOID=code, AREALAND=land),
                geometry=dict(type="Polygon", coordinates=[ring]))


def stop(x, label, mode="0", kind="0", parent=""):
    return dict(stop_lon=x, stop_lat=40, stop_type=mode, location_type=kind,
                parent_station=parent, stop_id=label, feed_id="service")


def test_station_screen_and_platform_merging():
    records = [
        stop(-76, "a", mode="1;3"), stop(-75.9994, "b"),  # ~51 m away
        stop(-75.9988, "c", mode="2"),  # ~102 m from a. No transitive chaining.
        stop(-75, "bus", mode="3;11"),
        stop(-76.5, "entrance", kind="2"), stop(-76.6, "node", kind="3"),
        stop(-76.7, "boarding", kind="4"),
        stop(-77, "parent", kind="1"), stop(-77.002, "platform", parent="parent"),
    ]
    expected = [(-77, 40), (-76, 40), (-75.9988, 40)]
    assert geo.stations(records, 80) == expected
    assert geo.stations(reversed(records), 80) == expected
    assert len(geo.stations(records, 40)) == 4
    assert len(geo.stations(records, 120)) == 2


def test_islands_holes_and_shared_boundary():
    first = feature("a", rectangle(0, 0, 2, 2))
    first["geometry"]["type"] = "MultiPolygon"
    first["geometry"]["coordinates"] = [
        [rectangle(0, 0, 2, 2), rectangle(.4, .4, 1.4, 1.4)], [rectangle(4, 4, 5, 5)]
    ]
    second = feature("b", rectangle(2, 0, 3, 2))
    index = geo.index_shapes([second, first])
    assert geo.locate(4.5, 4.5, index) == "a"
    assert geo.locate(1, 1, index) is None
    assert geo.locate(2, 1, index) == "b"
    assert geo.locate(10, 10, index) is None


def test_no_data_is_distinct_from_observed_bus_only():
    counties = [feature("42001", rectangle(-80, 39, -79, 41)),
                feature("42003", rectangle(-79, 39, -78, 41))]
    data = geo.county_rows(counties, [stop(-79.5, "bus", mode="3"), stop(-76, "outside")], 80)
    assert data[0]["stops"] == 0 and data[0]["allStops"] == 1
    assert data[1]["stops"] is data[1]["allStops"] is None
    assert data[1]["areaKm2"] == 1


def test_tract_join_uses_detailed_coordinates_and_rejects_lost_locations():
    county = dict(fips="42001", areaKm2=1, stations=[(.99, .5)], stops=1)
    code = "42001000001"
    exact = {code: feature(code, rectangle(0, 0, 1, 1))}
    sketch = {code: feature(code, rectangle(0, 0, .98, 1))}
    result = tracts.local_map(county, exact, sketch)["features"][0]
    assert result["properties"] == {"areaKm2": 1, "stops": 1}
    assert result["geometry"]["coordinates"][0] == rectangle(0, 0, .98, 1)[::-1]
    with pytest.raises(ValueError, match="Unreconciled"):
        tracts.local_map(county, sketch, exact)
    with pytest.raises(ValueError, match="land area"):
        tracts.local_map(dict(county, areaKm2=2), exact, sketch)


def test_missing_arcgis_page_and_changed_vintage_fail_closed(monkeypatch):
    def incomplete(name, url):
        return {"count": 1} if name == "count.json" else {"features": []}
    monkeypatch.setattr(geo, "download", incomplete)
    with pytest.raises(ValueError, match="Incomplete"):
        geo.fetch_stops()
    with pytest.raises(ValueError, match="reference release"):
        geo.verify("ntm-stop-attributes", [{"unexpected": "revision"}])


def test_pennsylvania_snapshot_includes_every_county():
    counties = json.loads((geo.PUBLIC / "pa.json").read_text())["counties"]
    shapes = json.loads((geo.PUBLIC / "pa-counties.json").read_text())["features"]
    assert len(counties) == len(shapes) == 67
    assert {c["fips"] for c in counties} == {s["id"] for s in shapes}
    assert sum(c["stops"] is None for c in counties) == 13
    assert sum(c["stops"] == 0 for c in counties) == 46
    assert sum(c["stops"] or 0 for c in counties) == 583
    assert sum(c["allStops"] or 0 for c in counties) == 37_003
    assert sum(c["rawRailStops"] or 0 for c in counties) == 1_108
    for county in counties:
        assert len(county["stations"]) == (county["stops"] or 0)


def test_tract_identifiers_areas_and_station_counts_reconcile():
    region = geo.PUBLIC / "local"
    if not region.exists():
        if os.environ.get("CI"):
            pytest.fail("CI must generate the optional maps with make data")
        pytest.skip("Run make data to verify all tract maps")
    total = 0
    for county in json.loads((geo.PUBLIC / "pa.json").read_text())["counties"]:
        fips = county["fips"]
        features = json.loads((region / f"{fips}.geo.json").read_text())["features"]
        rows = json.loads((region / f"{fips}.json").read_text())["tracts"]
        total += len(features)
        assert {f["id"] for f in features} == {r["geoid"] for r in rows}
        assert all(f["id"].startswith(fips) and len(f["id"]) == 11 for f in features)
        land = sum(round(f["properties"]["areaKm2"] * 1_000_000) for f in features)
        assert land == round(county["areaKm2"] * 1_000_000)
        counts = [f["properties"]["stops"] for f in features]
        if county["stops"] is None:
            assert all(n is None for n in counts)
        else:
            assert sum(counts) == county["stops"]
    assert total == tracts.TRACT_COUNT
