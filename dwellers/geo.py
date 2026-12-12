"""Build PA county inputs and display maps from public, key-free sources.

Join stops using Census boundaries, never the much coarser display map.
The housing model consumes counts and land area, not a map's pixel area.
"""
from __future__ import annotations

import hashlib
import json
import math
import re
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/geo"
PUBLIC = ROOT / "public"
GEO_FILE = ROOT / "data/pa-geo.json"
HASHES = json.loads(Path(__file__).with_name("geo_sha256.json").read_text())
ACCESSED = "2026-12-12"  # reference snapshot, verified by canonical hashes
ATLAS = "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json"
TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer"
NTM = ("https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/"
       "NTAD_National_Transit_Map_Stops/FeatureServer/0")
# Include all PA land and trim nearby states using polygons below.
WINDOW = dict(geometry="-80.6,39.6,-74.6,42.3", geometryType="esriGeometryEnvelope",
              inSR=4326, spatialRel="esriSpatialRelIntersects", where="1=1",
              returnGeometry="false", f="json")
PAGE_SIZE = 16_000
ISC = """Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE."""


def save(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
    tmp.replace(path)


def download(name: str, url: str) -> dict:
    """Cache only complete, parseable responses. ArcGIS can send errors as HTTP 200."""
    path = CACHE / name
    if path.exists():
        return json.loads(path.read_bytes())
    print("Fetching", name, flush=True)
    for attempt in range(3):
        try:
            with urlopen(url, timeout=180) as response:
                value = json.load(response)
            if "error" in value:
                raise ValueError(value["error"])
            save(path, value)
            return value
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def verify(name: str, records: list | dict):
    """Pin parsed values, ignoring whitespace and JSON member order on live servers."""
    canonical = json.dumps(records, sort_keys=True, separators=(",", ":"))
    if hashlib.sha256(canonical.encode()).hexdigest() != HASHES[name]:
        raise ValueError(f"{name} differs from the reference release. Check .cache/geo and "
                         "review the new source vintage before updating geo_sha256.json.")


def tiger_url(layer: int, fields: str, *, display=False, **page) -> str:
    # Only display outlines are generalized. Join stations at source precision.
    query = dict(where="STATE='42'", outFields=fields, returnGeometry="true",
                 outSR=4326, geometryPrecision=7)
    if display:
        query.update(geometryPrecision=5, maxAllowableOffset=0.0001)
    return f"{TIGER}/{layer}/query?" + urlencode({**query, "f": "geojson", **page})


def map_collection(atlas: dict, kind: str, ids: set[str]) -> dict:
    """Unpack only the required TopoJSON arcs. Preserve D3's clockwise exteriors."""
    sx, sy = atlas["transform"]["scale"]
    tx, ty = atlas["transform"]["translate"]

    def ring(indexes):
        points = []
        for index in indexes:
            # Negative indexes refer to the bitwise complement, traversed backwards.
            x = y = 0
            arc = []
            for dx, dy in atlas["arcs"][index if index >= 0 else ~index]:
                x, y = x + dx, y + dy
                arc.append([round(tx + sx * x, 5), round(ty + sy * y, 5)])
            if index < 0:
                arc.reverse()
            points.extend(arc[1:] if points else arc)
        if points[0] != points[-1]:
            raise ValueError("Unclosed display polygon")
        return points

    features = []
    for obj in atlas["objects"][kind]["geometries"]:
        if obj["id"] not in ids:
            continue
        if obj["type"] == "Polygon":
            coords = [ring(r) for r in obj["arcs"]]
        else:
            # The 10m atlas collapses one small Delaware island to a line.
            parts = [[ring(r) for r in part] for part in obj["arcs"]]
            coords = [part for part in parts if len(part[0]) >= 4]
        features.append(dict(type="Feature", id=obj["id"], properties=obj["properties"],
                             geometry=dict(type=obj["type"], coordinates=coords)))
    if {f["id"] for f in features} != ids:
        raise ValueError(f"Missing {kind} in display map")
    return dict(type="FeatureCollection", features=sorted(features, key=lambda f: f["id"]),
                source=ATLAS, license=ISC)


def polygons(geometry: dict):
    coords = geometry["coordinates"]
    return [coords] if geometry["type"] == "Polygon" else coords


def in_ring(x: float, y: float, ring: list) -> bool:
    """A horizontal ray crosses a closed ring an odd number of times inside."""
    inside = False
    x0, y0 = ring[-1]
    for x1, y1 in ring:
        # Half-open edges avoid counting the same vertex twice.
        if (y1 > y) != (y0 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            inside = not inside
        x0, y0 = x1, y1
    return inside


def index_shapes(features: list[dict]) -> list:
    """Keep bounding boxes so most joins need only four comparisons."""
    shapes = []
    for feature in sorted(features, key=lambda f: f["properties"]["GEOID"]):
        for part in polygons(feature["geometry"]):
            xs, ys = zip(*part[0])
            shapes.append((min(xs), min(ys), max(xs), max(ys), part, feature["properties"]["GEOID"]))
    return shapes


def locate(x: float, y: float, shapes: list) -> str | None:
    for left, bottom, right, top, part, geoid in shapes:
        if (left <= x <= right and bottom <= y <= top
                and in_ring(x, y, part[0]) and not any(in_ring(x, y, hole) for hole in part[1:])):
            return geoid
    return None


def is_rail(row: dict) -> bool:
    # Multimodal stops carry semicolon-delimited GTFS route types.
    return bool({"0", "1", "2"}.intersection(row["stop_type"].split(";")))


def near(a, b, metres):
    """Local equirectangular distance, adequate for a platform-scale threshold."""
    dx = (a[0] - b[0]) * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot(dx, a[1] - b[1]) * math.pi * 6_371_000 / 180 <= metres


def stations(rows: list[dict], metres: float) -> list:
    """Consolidate station IDs, then nearby platforms without chaining down a line."""
    by_station = {}
    for row in rows:
        if not is_rail(row) or row["location_type"] in {"2", "3", "4"}:
            continue  # Skip entrances, internal nodes and boarding areas.
        key = (row["feed_id"], row["parent_station"] or row["stop_id"])
        # Prefer a station record. Otherwise choose one deterministic platform.
        priority = (row["location_type"] != "1", row["stop_lon"], row["stop_lat"])
        if key not in by_station or priority < by_station[key]:
            by_station[key] = priority
    result = []
    for point in sorted((x, y) for _, x, y in by_station.values()):
        if not any(near(point, old, metres) for old in result):
            result.append(point)
    return result


def fetch_stops() -> list[dict]:
    url = NTM + "/query?" + urlencode(WINDOW)
    total = download("count.json", url + "&returnCountOnly=true")["count"]
    fields = "OBJECTID,feed_id,stop_id,parent_station,location_type,stop_type,stop_lon,stop_lat"
    def get_page(offset):
        page = urlencode(dict(outFields=fields, orderByFields="OBJECTID", resultType="standard",
                              resultOffset=offset, resultRecordCount=PAGE_SIZE))
        result = download(f"pa-{offset}.json", url + "&" + page)
        return [f["attributes"] for f in result["features"]]

    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = [r for page in pool.map(get_page, range(0, total, PAGE_SIZE)) for r in page]
    if not total or len(rows) != total or len({r["OBJECTID"] for r in rows}) != total:
        raise ValueError("Incomplete or overlapping NTM pages. Refresh .cache/geo together.")
    verify("ntm-stop-attributes", rows)
    return rows


def county_rows(features, rows, radius):
    shapes = index_shapes(features)
    grouped = defaultdict(list)
    for row in rows:
        geoid = locate(row["stop_lon"], row["stop_lat"], shapes)
        if geoid:  # the request's rectangle also covers portions of other states
            grouped[geoid].append(row)
    counties = []
    for feature in sorted(features, key=lambda f: f["properties"]["GEOID"]):
        props = feature["properties"]
        fips = props["GEOID"]
        group = grouped[fips]
        points = stations(group, radius)
        # No observed records means coverage is unknown. Only report a measured
        # zero when the data show some service but no qualifying rail location.
        counties.append(dict(fips=fips, areaKm2=int(props["AREALAND"]) / 1_000_000,
                             allStops=len(group) or None, rawRailStops=sum(map(is_rail, group)) if group else None,
                             stops=len(points) if group else None, stations=points))
    return counties


def main():
    radius = json.loads((ROOT / "assumptions.json").read_text())["constants"]["stationRadius"]["value"]
    census_url = tiger_url(82, "GEOID,NAME,AREALAND")
    features = download("precise-counties.json", census_url)["features"]
    verify("precise-counties.json", sorted(features, key=lambda f: f["properties"]["GEOID"]))
    ids = {f["properties"]["GEOID"] for f in features}
    if len(features) != 67 or len(ids) != 67 or not all(f.startswith("42") for f in ids):
        raise ValueError("Expected all 67 PA counties")
    atlas = download("counties-10m.json", ATLAS)
    verify("counties-10m.json", atlas)
    save(PUBLIC / "pa-counties.json", map_collection(atlas, "counties", ids))
    neighbors = {"09", "10", "11", "24", "25", "34", "36", "39", "51", "54"}
    save(PUBLIC / "pa-context.json", map_collection(atlas, "states", neighbors))
    metadata = download("stops-info.json", NTM + "?f=pjson")
    vintage = re.search(r"compiled on (.*?) from", metadata["description"])
    rows = fetch_stops()
    counties = county_rows(features, rows, radius)
    sources = [
        dict(name="USDOT Bureau of Transportation Statistics · National Transit Map Stops",
             url=NTM, vintage=vintage.group(1) if vintage else str(metadata["editingInfo"]["lastEditDate"]),
             accessed=ACCESSED, terms=metadata["copyrightText"],
             termsUrl="https://creativecommons.org/licenses/by/3.0/us/",
             sha256={"ntm-stop-attributes": HASHES["ntm-stop-attributes"]},
             notes=f"Adapted from {len(rows):,} points in a PA bounding box. Clip to counties. Count all records for comparison. Major means tram/light rail, subway or rail (GTFS 0, 1, 2), a fixed-guideway proxy without a frequency test. Exclude entrances, nodes and boarding areas. Collapse station parents within a feed, then merge nearby locations within {radius:g} m per county. This can merge separate stops or split stations. No records means unknown. Feeds can be incomplete."),
        dict(name="U.S. Census Bureau · TIGERweb counties", url=census_url,
             vintage="ACS 2023", accessed=ACCESSED, terms="U.S. public domain",
             sha256={"precise-counties.json": HASHES["precise-counties.json"]},
             notes="Assign stop coordinates to county polygons at source resolution. Convert AREALAND from square metres to km², excluding water. Stops across boundaries are not shared between counties."),
        dict(name="U.S. Atlas · county and regional maps", url=ATLAS,
             vintage="us-atlas 3.0.1, 2017 Census cartographic boundaries",
             accessed=ACCESSED, terms="ISC, © 2013–2019 Michael Bostock",
             sha256={"counties-10m.json": HASHES["counties-10m.json"]},
             termsUrl="https://github.com/topojson/us-atlas/blob/master/LICENSE",
             notes="Decode PA county and nearby state outlines to GeoJSON for display. Generalized boundaries do not determine stop assignments or areas."),
        dict(name="U.S. Census Bureau · TIGERweb tracts", url=f"{TIGER}/8",
             vintage="ACS 2023", accessed=ACCESSED, terms="U.S. public domain",
             sha256={k: v for k, v in HASHES.items() if "tracts-" in k},
             notes="Join representative stations to 11-digit tract identifiers at source resolution. Divide dry land m² by 1,000,000. Generalize display only to 0.0001°. Omit the outline of the water-only Lake Erie tract. Local estimates do not enter statewide counts."),
    ]
    save(GEO_FILE, dict(counties=counties, sources=sources))
    print(f"PA geography: {len(counties)} counties, {sum(c['stops'] or 0 for c in counties)} qualifying locations")


if __name__ == "__main__":
    main()
