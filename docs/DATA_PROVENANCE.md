# Data provenance

Pennsylvania’s benchmark uses the same public data families as the team’s [December 9 prototype](https://github.com/chloealimurong/housing-challenge-data-dwellers/tree/033019189d5db91c072a2f479b1a6229ef0a13f6). The analytical unit is a county. All 67 contribute to the baseline. Transit coverage varies by county. Smaller geographies support exploration only.

## Dataset inventory

The dates refer to the inputs used to build this snapshot. Each provider retains its own terms. The code license covers the team’s software.

| Dataset and source | Vintage | Accessed | Terms | Category |
| --- | --- | --- | --- | --- |
| Census Bureau [ACS detailed tables](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/) | 2019–2023 five-year estimates | 2026-12-12 | U.S. federal public domain | Public |
| Census Bureau [ACS geography labels](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/documentation/Geos20235YR.txt) | 2023 five-year release | 2026-12-12 | U.S. federal public domain | Public |
| Census Bureau [historical ACS tables](https://www2.census.gov/programs-surveys/acs/summary_file/2018/prototype/5YRData/) | 2014–2018 five-year estimates | 2026-12-12 | U.S. federal public domain | Public |
| Census Bureau [urban and rural county counts](https://www2.census.gov/geo/docs/reference/ua/2020_UA_COUNTY.xlsx) | 2020 Census, September 2023 update | 2026-12-12 | U.S. federal public domain | Public |
| Census Bureau [Building Permits Survey county files](https://www2.census.gov/econ/bps/County/) | Annual 2021–2025 | 2026-12-12 | U.S. federal public domain | Public |
| Census Bureau [county population estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv) | Vintage 2025, July 1 2020–2025 | 2026-12-18 | U.S. federal public domain | Public |
| HUD [American Housing Survey, Components of Inventory Change](https://www.huduser.gov/portal/datasets/cinch/cinch15/National-Report.pdf) | 2015–2017 national report, Appendix A tables | 2026-12-17 | U.S. federal public domain | Public |
| U.S. Department of Transportation, Bureau of Transportation Statistics [National Transit Map Stops](https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0) | September 23, 2026 compilation | 2026-12-12 | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). Adapted by filtering, grouping and aggregating stops. | Public |
| Census Bureau TIGERweb [counties](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/82) and [tracts](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/8) | ACS 2023 boundaries | 2026-12-12 | U.S. federal public domain | Public |
| Michael Bostock, [U.S. Atlas](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json) | us-atlas 3.0.1, 2017 cartographic boundaries | 2026-12-12 | [ISC](https://github.com/topojson/us-atlas/blob/master/LICENSE), © 2013–2019 Michael Bostock. Notice embedded in derived maps. | Third-party |
| [Pennsylvania inputs and benchmark outputs](../public/pa.json) and generated local files | December 2026 build | 2026-12-12 | Derived from the preceding sources. Retain the USDOT attribution and map notices. | Team-created |
| Optional [Census Data API](https://api.census.gov/data/2023/acs/acs5/examples.html): ACS 2019–23, [ACS 2014–18](https://api.census.gov/data/2018/acs/acs5) and [2020 Census DHC](https://api.census.gov/data/2020/dec/dhc) P2 | Same releases as the snapshot | Requested on demand for states other than Pennsylvania | [Census API terms](https://www.census.gov/data/developers/about/terms-of-service.html) | Public |
| [National permit cost table](../public/national-costs.json) | Building Permits Survey 2021–2025, every county | 2026-12-12 | Derived from the pinned BPS files with the Pennsylvania rule | Team-created |
| [National population table](../public/national-population.json) | Census population estimates, Vintage 2025, every county | 2026-12-18 | July 1 population for 2020, 2023 and 2025, from the pinned national file | Team-created |
| Optional live TIGERweb outlines and National Transit Map rail stops | ACS 2023 boundaries · current service | Requested on demand | As listed above | Public |

The team did not incorporate private records, separate statewide parcel or zoning files, or the earlier Philadelphia parcel analysis into these estimates. The starter’s [source directory](../data/DATA_SOURCES.md) lists possible resources. Only the sources above feed the benchmark and local views.

## Cleaning and preparation

### American Community Survey

[The Census table-based files](https://www.census.gov/programs-surveys/acs/data/summary-file.2023.html) provide the estimates from the prototype’s API calls without requiring a key. [The reader](../dwellers/fetch.py) selects estimate columns by name. The 2018 prototype uses suffixes such as `_002E` and the 2023 tables use `_E002`. A zero remains a zero. Blanks, negative codes and nonnumeric cells are missing. A partial distribution is withheld as a whole.

| Table and estimate numbers | Role |
| --- | --- |
| B25001 001 and B25034 002 | Housing stock and surviving units built since 2020. The historical check uses the corresponding 2018 counts for stock and construction since 2014. |
| B25076, B25077, B25078 001 | Lower quartile, median and upper quartile of owner-reported home values. |
| B25081 001–002 | Owner-occupied units and those with a mortgage. |
| B25032 001, 003–004, 013 | Occupied units, owner-occupied single-family detached and attached units, and renter-occupied units. |
| B25024 002–003 | All single-family detached and attached units, including renter-occupied and vacant homes. |
| B25118 003–013 | Eleven owner household income brackets. |
| B25056 003–026 | Twenty-four cash contract rent brackets. Excludes units with no cash rent. |

Match the state and county files on zero-padded Census geography codes. Select summary levels 040 and 050 for Pennsylvania and its counties. Preserve the statewide ACS record for reconciliation. Run the model on counties and sum their unrounded results. Income and value distributions can differ within a state, so running a nonlinear model once on state averages can change the answer.

[Local details](../dwellers/local.py) use summary levels 140 and 060. Preserve the full 11-digit tract or 10-digit county subdivision identifier. Join published names and group by the first five digits. Local areas inherit the county permit proxy. Subdivisions also inherit county transit coverage. Of 3,446 tract rows, 176 lack complete comparison inputs. Of 2,573 subdivision rows, 93 lack them. The snapshot withholds local comparisons with missing estimates, no housing or occupied units, or empty cash-rent or owner-income distributions.

### Historical rural and urban check

Read the `2020_UA_COUNTY` worksheet. Divide rural population (`POP_RUR`) by total county population (`POP_COU`). At least half rural classifies a county as rural for this diagnostic. This produces 35 rural and 32 other counties. The statewide share uses population totals. The [county workbook](https://www.census.gov/programs-surveys/geography/guidance/geo-areas/urban-rural.html) supplies the counts used for the same distinction as the prototype’s 2020 Census DHC P2 query. A fixed 2020 classification spans both historical windows.

### Population estimates and home losses

Read county rows (`SUMLEV` 050) of the Vintage 2025 national file and keep `POPESTIMATE2020`, `POPESTIMATE2023` and `POPESTIMATE2025`. The file has no checksum until its first download: `DWELLERS_PIN=1 make data` records it in `dwellers/census_sha256.json`, and every later build verifies it. Pennsylvania rows go into `pa.json`. Every county goes into `national-population.json` for live states, because the keyed Census API does not serve the 2025 estimates.

The AHS figures are typed into `assumptions.json` from Appendix A of the 2015–2017 national report: regional stock, permanent losses and homes added in other ways, and permanent losses by year built and type of building. HUD withdrew the 2017–2019 report for a coding error. Each county's mix of homes comes from every group in ACS B25034 and B25024. Pennsylvania's region (Northeast) uses the ACS region row, or the sum of its nine states if the region row is absent from the summary file.

### Permit valuations

Read `co2021a.txt` through `co2025a.txt`. All five downloaded files matched the [team’s copies](https://github.com/chloealimurong/housing-challenge-data-dwellers/tree/033019189d5db91c072a2f479b1a6229ef0a13f6/data_cache) byte for byte. Use the first four size groups, including imputed estimates. Skip the repeated reported-only series. Sum valuations and units across years before dividing. Round the resulting dollars per unit once.

Apply [the team’s rule](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/R/bps_hard_cost.R#L14-L69). When at least 20 units appear in buildings with five or more units, use that county ratio. Otherwise use all building types locally. With no local denominator, use the Pennsylvania ratio, then the national multifamily ratio if necessary.

| Default input | Counties | Example | Reason |
| --- | ---: | --- | --- |
| Local buildings with five or more units | 36 | Philadelphia, $149,059 per unit | 31,005 units meet the size definition. |
| All local building types | 30 | Carbon, $281,100 | Only 17 qualifying units among 812 total. The small sample alone gives $149,348. |
| Pennsylvania buildings with five or more units | 1 | Cameron, $139,252 | No authorized units in the five files. This does not prove no construction occurred. |
| National fallback | 0 | Unused | A state estimate was available. |

The 31 counties using a substitute account for 10,019 of 151,882 authorized units, about 6.6%. This denominator measures permits. It does not measure the share of homes affected by a policy.

### Transit and maps

[The geography pipeline](../dwellers/geo.py) checks the page count and distinct object IDs in the transit feed. It retrieves 44,603 records in a bounding box surrounding Pennsylvania. A point-in-polygon join to detailed TIGERweb counties retains 37,003 records. Divide land area in square metres by 1,000,000 for square kilometres. Exclude water.

For a reproducible definition of major transit, identify tram or light rail, subway and rail service using GTFS route types 0, 1 and 2. Of 1,108 rail-related records, remove entrances, internal nodes and boarding areas. Prefer one station or platform per feed and parent identifier, falling back to the stop identifier. Keep a separate location when it lies more than 80 metres from previously retained locations in that county. The result is 583 representative locations in eight counties. A further 46 counties show service records and zero qualifying rail locations. For the 13 counties with no records, the transit increment remains unknown. The statewide transit row combines the statewide baseline with the increment for covered counties only.

[Tract preparation](../dwellers/tracts.py) assigns the retained coordinates using detailed boundaries, checks that station counts and land areas reconcile, and simplifies only display shapes. The water-only Lake Erie tract has no displayed outline. Generalized U.S. Atlas polygons provide county display and regional context. The model never measures land or determines station membership from those generalized outlines.

## Known limitations

- ACS estimates pool five survey years. Small areas can have large sampling errors. Sensitivity ranges change assumptions and do not incorporate the survey’s margins of error. Contract rents describe occupied units rather than asking rents for new buildings.
- [Census cautions about permit valuations](https://www.census.gov/construction/bps/methodology.html). These figures can differ from construction outlays. The proxy pools nominal 2021–2025 dollars and the ACS reports 2023-dollar rents. There is no independent construction price adjustment. Test the hard-cost scale before interpreting small differences.
- The September 2026 transit snapshot postdates the housing survey. The rail definition omits frequent bus service. Counts cannot establish frequency, walkable access, parcel eligibility or coverage across county borders. Platform grouping can combine distinct stops or split a large station.
- The published [Census checksums](../dwellers/census_sha256.json) and [geography checksums](../dwellers/geo_sha256.json) identify the snapshot. Live services can replace older records. A checksum failure requires source review. A hash alone cannot recover retired data.

## Restricted, sensitive or personal data

This build uses aggregate public statistics and public transit locations. It includes no household-level, address-level or personally identifying records. Small-cell estimates should never be combined with external information to identify people or businesses. Optional live queries use a user-supplied key in browser memory and send it directly to the Census Bureau. The app excludes keys from files, exports and logs. Data Dwellers produces the scenario results independently. No agency endorsement is implied.
