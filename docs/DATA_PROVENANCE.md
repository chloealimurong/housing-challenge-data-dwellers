# Data Provenance

The tool uses public data only. Most of it loads live when someone picks a place. Two small files are saved in `data/`. The code license does not cover the data: each source keeps its own terms.

# Dataset Inventory

"Live" means the browser requests the data each time the tool is used, so there is no saved copy and no single access date.

| Dataset | Source | Version / vintage | Access date | License / terms | Category |
| --- | --- | --- | --- | --- | --- |
| American Community Survey (ACS) 5-year | Census Bureau, [Data API](https://www.census.gov/data/developers/data-sets/acs-5year.html) | 2019–2023 | Live | US government work, public domain. [API terms](https://www.census.gov/data/developers/about/terms-of-service.html) | Public |
| ACS 5-year, earlier periods | Census Bureau, [Data API](https://www.census.gov/data/developers/data-sets/acs-5year.html) | 2014–2018, and 2009–2013 for the accuracy check | Live | Same as above | Public |
| Rural and urban population (P2) | Census Bureau, [2020 Census DHC](https://api.census.gov/data/2020/dec/dhc.html) | 2020 | Live | Same as above | Public |
| Census tract and city shapes, and Connecticut planning regions | Census Bureau, [TIGERweb](https://tigerweb.geo.census.gov/) | Current service; ACS 2023 for Connecticut | Live | US government work, public domain | Public |
| County shapes | [us-atlas](https://github.com/topojson/us-atlas), made from Census shapes | 3.0.1 | Live | [ISC](https://github.com/topojson/us-atlas/blob/master/LICENSE) | Third-party |
| Transit stops | US DOT, [National Transit Map Stops](https://geodata.bts.gov/datasets/national-transit-map-stops/explore) | Current service | Live | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). We filter, group and count the stops. | Public |
| Philadelphia properties (`opa_properties_public`) | City of Philadelphia, [OpenDataPhilly](https://opendataphilly.org/datasets/philadelphia-properties-and-assessment-history) | Updated daily | Live | [City of Philadelphia terms of use](https://metadata.phila.gov/#help/help-faqs/what-are-the-terms-of-use/) | Public |
| Philadelphia building footprints (`LI_BUILDING_FOOTPRINTS`) | City of Philadelphia, [OpenDataPhilly](https://opendataphilly.org/datasets/building-footprints/) | Updated by the city | Live | [City of Philadelphia terms of use](https://metadata.phila.gov/#help/help-faqs/what-are-the-terms-of-use/) | Public |
| Building outlines, all states | FEMA and Oak Ridge National Laboratory, [USA Structures](https://catalog.data.gov/dataset/usa-structures) | Current service | Live | [US government work](https://www.usa.gov/government-works), as listed on Data.gov. Credit FEMA and ORNL. | Public |
| Made-up lots, `examples/fake_lots_pittsburgh.csv` | Data Dwellers | – | December 2026 | Apache-2.0. Not real places. | Team-created |
| Permit value per home, `data/bps_hard_cost.json` | Census Bureau, [Building Permits Survey](https://www.census.gov/construction/bps/) | 2021–2025, combined | December 2026 | US government work, public domain | Team-created from public data |
| Permit value per single-family home, `data/bps_single_family.json` | Census Bureau, [Building Permits Survey](https://www.census.gov/construction/bps/) | 2021–2025, combined | December 2026 | US government work, public domain | Team-created from public data |
| ADU loan rate, in `data/fred.json` | Bankrate, LLC, Home Equity Line of Credit Rate, through [FRED, BRMHELOC01](https://fred.stlouisfed.org/series/BRMHELOC01) | Week of November 11, 2026 | December 2026 | Copyright Bankrate, LLC. We keep one value and cite it. [FRED terms](https://fred.stlouisfed.org/legal/) | Third-party |
| Construction prices, `data/fred.json` | Bureau of Labor Statistics through [FRED, WPUIP231120](https://fred.stlouisfed.org/series/WPUIP231120) | Yearly averages, 2017–2025 | December 2026 | BLS data is public domain. [FRED terms](https://fred.stlouisfed.org/legal/) | Team-created from public data |
| Homes lost, by region | HUD, [Components of Inventory Change](https://www.huduser.gov/PORTAL/datasets/cinch/cinch15/National-Report.pdf), from the American Housing Survey | 2015–2017 | December 2026 | US government work, public domain | Public |
| Pennsylvania test numbers, `tests/pennsylvania.json` | Census Bureau, ACS 5-year | 2019–2023 | December 2026 | US government work, public domain | Public |

No dataset was supplied by a state for the challenge.

# Cleaning and Preparation

**ACS**

| Table | What we use it for |
| --- | --- |
| B25001 | Homes today |
| B01003 | Population in each period, for growth and homes per person |
| B25024 | Single-family homes, detached and attached |
| B25032 | Owner-occupied single-family homes, and the share of homes that are rented |
| B25076–B25078, B25081, B25118 | Home values, mortgages and owner incomes, for the ADU scenario |
| B25056 | Rents, for the fee scenario |
| B19013, B25063, B25075 | Median household income, rents with utilities and home values, for the affordable supply map (`R/supply_by_affordability_map.R`). The map is background and does not feed the model. |

- The Census marks missing values with negative codes. We treat them as missing.
- Homes are assumed to be spread evenly inside each rent and income bracket.

**Building Permits Survey.** We add up permit value and homes permitted for 2021 to 2025, for buildings with 5 or more homes, and divide one by the other. `R/bps_hard_cost.R` makes the file. The tool uses the state and US values only. Some county values in the file are house costs, because those counties had no apartment permits.

For ADU costs we do the same for single-family homes, with `R/bps_single_family.R`. We leave out counties with fewer than 100 of these homes, or with an average under $50,000, and use the state average there.

**FRED.** `R/fred.R` averages the monthly index for each full year. We use it to put permit values in 2023 dollars, the same as ACS rents. It also saves the latest weekly home equity line rate.

**American Housing Survey.** We typed in the regional totals from the report's tables. Net homes lost = homes gone for good minus older homes that came back. We divide by 2 to get a yearly rate.

**Transit stops.** The service lists each platform and each side of the street separately. We count stops within about 200 meters as one place. Rail, subway, light rail and trolley stops count as major.

**Philadelphia lots.** We keep single-family properties that have a lot size on record. If the building type or size is missing, the lot is judged by the rules in [Model & Assumptions](MODEL_AND_ASSUMPTIONS.md).

# Known Limitations

- **Small places have wide survey error.** The tool does not show ACS margins of error.
- **Loss rates are regional and from 2015–2017.** They cannot show local differences.
- **Permit values are state averages,** and may be lower than the true cost to build.
- **The ACS growth rate reflects the 2020 Census,** which reset the population counts between our two periods.
- **Transit stops do not show how often service runs.** Some agencies may be missing from the national map.
- **Connecticut** replaced its 8 counties with 9 planning regions in 2022. We use the planning regions, so they can't be compared with the older ACS.
- **Live sources can change or go offline.** Results can shift slightly when a source is updated.

# Restricted, Sensitive, or Personal Data

The tool uses no restricted or confidential data.

- **Census data** is published as totals for an area, not as records about people.
- **Philadelphia property records** are public and include street addresses. The tool requests the address, lot, building and zoning. It never requests owner names, and it does not save the records.
- **Files a user uploads** are read in the browser and are not sent anywhere. If a file has latitude and longitude, the map asks FEMA for the buildings in that area, so FEMA's service sees the edges of the area.
- **The Census API key** stays in the user's browser and is sent only to the Census API.