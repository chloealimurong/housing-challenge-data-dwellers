"""Produce separate small D3 tract maps. These never feed statewide estimates."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

from .geo import GEO_FILE, PUBLIC, download, index_shapes, locate, polygons, save, tiger_url, verify

TRACT_COUNT = 3446  # ACS 2023, Pennsylvania, including Lake Erie tract 9900
PAGE_SIZE = 1000


def tract_page(offset: int, display: bool):
    url = tiger_url(8, "GEOID,AREALAND", display=display, orderByFields="GEOID",
                    resultOffset=offset, resultRecordCount=PAGE_SIZE)
    name = ("tracts-" if display else "precise-tracts-") + f"{offset}.json"
    features = download(name, url)["features"]
    verify(name, features)
    return features


def tract_features(display: bool) -> dict:
    by_county = defaultdict(dict)
    with ThreadPoolExecutor(max_workers=4) as pool:
        pages = pool.map(lambda offset: tract_page(offset, display), range(0, TRACT_COUNT, PAGE_SIZE))
        for page in pages:
            for feature in page:
                code = feature["properties"]["GEOID"]
                if len(code) != 11 or not code.startswith("42"):
                    raise ValueError(f"Invalid tract code {code}")
                by_county[code[:5]][code] = feature
    if sum(map(len, by_county.values())) != TRACT_COUNT:
        raise ValueError("Tract download incomplete or duplicate identifiers")
    return by_county


def d3_geometry(feature):
    """TIGERweb supplies counterclockwise exteriors. D3 spherical maps expect clockwise."""
    if not feature["properties"]["AREALAND"]:
        return None  # Lake Erie water tract has no land or homes
    geometry = feature["geometry"]
    parts = [[list(reversed(ring)) for ring in part] for part in polygons(geometry)]
    coords = parts[0] if geometry["type"] == "Polygon" else parts
    return dict(type=geometry["type"], coordinates=coords)


def local_map(county, exact, display):
    if exact.keys() != display.keys():
        raise ValueError("Tract identifiers differ between detailed and display boundaries")
    if sum(f["properties"]["AREALAND"] for f in exact.values()) != round(county["areaKm2"] * 1e6):
        raise ValueError("Tract land area does not sum to county land area")
    # Assign to unsimplified boundaries. Roadside stations can sit just metres
    # from a tract edge, so using the rendered map here would lose locations.
    shapes = index_shapes(exact.values()) if county["stations"] else []
    counts = Counter(locate(x, y, shapes) for x, y in county["stations"])
    if None in counts or counts.total() != (county["stops"] or 0):
        raise ValueError(f"Unreconciled tract stations in {county['fips']}")
    features = []
    for code, feature in sorted(display.items()):
        land = exact[code]["properties"]["AREALAND"]
        if land != feature["properties"]["AREALAND"]:
            raise ValueError(f"Inconsistent land area in {code}")
        props = dict(stops=None if county["stops"] is None else counts[code], areaKm2=land / 1e6)
        features.append(dict(type="Feature", id=code, properties=props, geometry=d3_geometry(feature)))
    return dict(type="FeatureCollection", features=features)


def main():
    counties = json.loads(GEO_FILE.read_text())["counties"]
    detailed = tract_features(display=False)
    display = tract_features(display=True)
    if set(detailed) != set(display) or set(display) != {c["fips"] for c in counties}:
        raise ValueError("County sets differ between geographies")
    for county in counties:
        fips = county["fips"]
        result = local_map(county, detailed[fips], display[fips])
        save(PUBLIC / "local" / f"{fips}.geo.json", result)
    print(f"Prepared {TRACT_COUNT:,} tracts in {len(counties)} counties with reconciled areas and stations.")


if __name__ == "__main__":
    main()
