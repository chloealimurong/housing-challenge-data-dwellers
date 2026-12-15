# Model & Assumptions Overview

**Data Dwellers • Pennsylvania • December 2026**

## Purpose and scope

How many more homes might Pennsylvania gain over five years if one housing rule changes? The tool compares legalizing accessory dwelling units (ADUs), raising density near major transit stations and halving development fees. Each reform runs independently against current rules. The results help state and local staff decide which assumptions and places warrant closer investigation.

We measure **net change in the number of housing units**. Permits record permission to build. A stock change accounts for additions and losses, giving policymakers a measure closer to the homes available for occupancy. The model cannot establish that those homes will be built, occupied or affordable.

Our starting stock is the [2019–23 American Community Survey (ACS)](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/). It describes a [five-year period](https://www.census.gov/help/topics/faq.what-do-the-acs-5-year-estimates-represent.html). The projection is a hypothetical five-year continuation under specified conditions. It does not claim a current 2026 housing count or a calendar-year forecast.

### Other states

The same model runs for any state with a user's Census key. The inputs and formulas match Pennsylvania's. Three things differ. Census inputs are requested live, so results can change when Census revises a release. A county without a rail record counts as zero stations instead of unknown. A county with suppressed Census inputs drops out of that reform's total, and the result reports how many counties it covers. The baseline always includes every county. See the [README](../README.md#any-state-with-your-own-census-key) for sources and edge cases.

## How to read a result

Pennsylvania starts with 5,779,663 homes in the ACS. The baseline projects about 105,634 additions and 57,797 losses. Subtracting before rounding gives **47,838 net new homes**. A policy’s additional homes are the difference from that same baseline.

| Independent run | Net change | Change above baseline | Tested range above baseline |
| --- | --- | --- | --- |
| Current rules | +47,838 | Reference | Baseline net range 18,939–76,736 |
| One ADU allowed | +49,628 | +1,790 | 378–9,588 |
| Transit density | +58,430 | +10,593 | 4,300–21,185 |
| Halve fees | +50,370 | +2,532 | 973–4,088 |

The transit increment covers 54 counties with transit records. All 67 contribute to the baseline. We display model sensitivity to assumptions separately from survey uncertainty. The intervals are scenarios, with no statistical probability attached. Adding policy rows could count the same homes twice.

## Core assumptions and their rationale

The [benchmark specification](CHALLENGE_SPEC.md) sets the policy definitions, horizon and fee amount. All other numbers below describe choices for a transparent screening model. We retain team starting values where possible to allow comparison with the original implementation. A link to team code establishes the origin of a choice. It cannot validate that choice for Pennsylvania.

The tables below use the values, tested settings and explanations in [assumptions.json](../assumptions.json). A single setting indicates a fixed benchmark. We use ACS dollar estimates as published and pool permit valuations in nominal dollars. A change in the construction or land market can invalidate the assumptions.

### Current rules

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Annual housing loss](https://www2.census.gov/programs-surveys/popest/technical-documentation/methodology/2020-2025/2025-hu-meth.pdf) | 0.2% | 0.1% to 0.3% | Chloe assumes two lost homes per thousand per year. Test one to three. Census varies losses by age, type and region. Its method does not give this uniform value. |

### Accessory dwelling units

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [ADU construction cost](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | $600/sq ft | $300/sq ft to $750/sq ft | Retain the team’s high cost screen. Test half the budget through a 25% overrun. No Pennsylvania ADU cost sample supports a precise value. |
| [ADU size](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | 600 sq ft | 600 sq ft to 900 sq ft | One detached or semi-detached ADU per existing single-family lot with no added parking. Test up to 50% more floor space. Any smaller design is exploratory. |
| [Grant per ADU](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L55-L64) | $0 | $0 to $25,000 | The benchmark has no grant. The team’s $25,000 example reduces borrowing dollar for dollar down to zero. |
| [Share financed](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L216-L234) | 90% | 75% to 100% | The team assumes a 10% cash contribution. Compare one quarter down to financing the entire cost. |
| [Annual borrowing rate](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 7.5% | 5.5% to 9.5% | Stress a two-point shift around the team’s fixed-rate payment example. A real line of credit may reset. |
| [Loan term](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L216-L234) | 20 years | 10 years to 30 years | Level monthly payments over two decades. Test one and three decades. |
| [Income available for payment](https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/) | 45% | 25% to 45% | The team devotes up to 45% of gross income to this payment alone. Try 25% to reserve more for existing debts. A lender considers all obligations. |
| [Combined borrowing limit](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L216-L234) | 85% | 75% to 95% | Maximum share of value securing all loans. Test ten points either way around the team’s assumption. |
| [Mortgage balance vs. value](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L216-L234) | 50% | 30% to 70% | Assume mortgaged owners owe half of home value. Compare lighter and heavier debt loads. |
| [Detached lots with space](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 50% | 25% to 75% | The team uses half as a midpoint. Test a quarter to three quarters because lot geometry is unobserved. |
| [Attached lots with space](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 10% | 5% to 20% | Allow less room on attached lots. Half and double the team’s value test this uncertain physical screen. |
| [Additional ADU uptake](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 2% | 1% to 4% | Extra builds over five years among screened owners, beyond those already in the baseline. The team tests half and double. Local take-up is unknown. |

### Transit density

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Radius around major stops](https://www.transit.dot.gov/regulations-and-guidance/transportation-planning/nci-charrette-system-guide-transit-oriented) | 0.5 miles | 0.25 miles to 1 miles | FTA uses a typical half-mile walk. Compare half and double that radius. Straight-line proximity cannot capture barriers. |
| [Net extra homes per lot](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 2 units | 1 units to 3 units | Use greater height or floor area to allow three homes in place of one. Compare two through four total. This assumes the added capacity is used where redevelopment occurs. |
| [Additional redevelopment](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 1% | 0.5% to 2% | The team assumes one extra redevelopment per hundred nearby lots in five years. Test half and double for unknown zoning and demand. |

### Development fees

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Market cap rate](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 5.5% | 5% to 6% | The team’s assumed annual income yield. Stress a half percentage point on either side to test financing conditions. |
| [Development premium](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 1.5% | 1% to 2% | Add a return premium for development risk. Test half a point either side of the team’s default. |
| [Occupied share](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 95% | 90% to 100% | Assume one in twenty units vacant. Test full occupancy and twice that vacancy. |
| [Operating expense share](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/index.html#L126-L145) | 35% | 25% to 45% | Costs absorb about one third of collected rent in the original example. Vary by ten points. |
| [Permit valuation multiplier](https://www.census.gov/construction/bps/methodology.html) | 1× | 0.75× to 1.25× | BPS valuation is a cost proxy. Stress a quarter below and above it because estimates can differ from actual costs. Keep the original nominal dollars. |
| [Other soft costs](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/main.js#L272-L285) | $0/unit | $0/unit to $50,000/unit | Treat the team’s original $50,000 soft-cost line as the fee itself. Test up to an equal amount of additional non-fee costs. Land is omitted. |
| [Development fees](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | $50,000/unit | Fixed | Required fee before reform across all major categories. Local charges may differ. |
| [Reduction in fees](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | $25,000/unit | Fixed | The benchmark halves $50,000. A different reduction is an exploratory variant. |
| [Rental opportunity multiplier](https://api.census.gov/data/2023/acs/acs5/groups/B25032.html) | 1× | 0.5× to 1.5× | Use projected construction times renter share as a reference pool of proposals. Half and one-and-a-half times that pool test its uncertain scale. Census measures tenure only. |

### What the evidence supports

We found no Pennsylvania-wide estimate in the team’s data for incremental ADU uptake, physical lot fit, the extra redevelopment rate, or the number of rental proposals held back by fees. The scenarios make these assumptions visible and let the reader challenge them. In particular, the $600 ADU cost is a high-cost screening example. The [UC Berkeley owner survey](https://ternercenter.berkeley.edu/blog/cci-adu-survey/) found a much lower $250 per square foot median in California in 2021 across different ADU types. That study cannot supply a Pennsylvania price. Local contractor estimates would be preferable.

Behavioral rates represent **additional activity caused by reform**. For example, 2% ADU uptake means two extra builds over five years per hundred screened owners beyond existing activity. This interpretation avoids deliberately adding ordinary production twice. We cannot observe which lots already have these rights or whether projects move from another neighborhood.

## Data sources and cleaning steps

| Source and vintage | Access and terms | Preparation and limitations |
| --- | --- | --- |
| Census [ACS tables](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/), 2019–2023 | 2026-12-12 · Public domain | Join B25001, B25034, B25024, B25032, B25076–78, B25081, B25118 and B25056 by geographic code. Keep observed zeros. Suppressed cells and partial distributions remain missing. Small samples can be noisy. |
| Census [ACS labels](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/documentation/Geos20235YR.txt), 2023 release | 2026-12-12 · Public domain | Match names to 11-digit tract and 10-digit subdivision codes. Names alone can repeat across counties. |
| Census [historical ACS](https://www2.census.gov/programs-surveys/acs/summary_file/2018/prototype/5YRData/), 2014–2018 | 2026-12-12 · Public domain | Link B25001 stock and B25034 recent builds by county. Survey conditions can differ between periods. |
| [2020 Census rural counts](https://www2.census.gov/geo/docs/reference/ua/2020_UA_COUNTY.xlsx), Sept. 2023 update | 2026-12-12 · Public domain | Divide rural by total county population. A fixed 2020 classification can miss changes over time. |
| Census [Building Permits Survey](https://www2.census.gov/econ/bps/County/), 2021–2025 | 2026-12-12 · Public domain | Divide pooled valuations by authorized units for each county and building size. Permit values can differ from actual costs. |
| USDOT BTS [National Transit Map Stops](https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0), Sept. 23, 2026 | 2026-12-12 · [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) | Filter rail records, merge nearby platforms and count stations by county. Feeds may omit service. Counts cannot show frequency or walking access. |
| Census TIGERweb [counties](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/82) and [tracts](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/8), ACS 2023 | 2026-12-12 · Public domain | Assign stations to detailed polygons and exclude water from land area. Service across boundaries can be missed. |
| [U.S. Atlas](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json) 3.0.1, 2017 boundaries | 2026-12-12 · [ISC](https://github.com/topojson/us-atlas/blob/master/LICENSE) | Decode generalized county and state outlines for display only. Retain © 2013–2019 Michael Bostock and the license notice. |
| [Team outputs](../public/pa.json) and local files, Dec. 2026 | 2026-12-12 · Source terms apply | Verify hashes and match all 67 counties. Local views inherit county costs and subdivisions inherit county transit coverage. Retain USDOT and map notices. |
| Optional [Census Data API](https://api.census.gov/data/2023/acs/acs5/examples.html), ACS 2019–2023 | Docs 2026-12-12 · [API terms](https://www.census.gov/data/developers/about/terms-of-service.html) | Query on demand by county or subdivision. Check missing codes. Results depend on live service and stay outside the benchmark. |

We use public aggregate statistics and station locations. Linking small groups to outside records can identify individuals. Avoid such links. [Data provenance](DATA_PROVENANCE.md) details the joins, missing values and source checks.

## Methodological approach

Tests compare [browser calculations](../src/model.ts) with [Python](../dwellers/model.py) for every statewide estimate, range and driver, plus intermediate values for edited cases. See [the regression checks](REGRESSION.md).

Sum county estimates before rounding to preserve local income, rent and cost differences. Tract and subdivision estimates can diverge from county totals because the screens are nonlinear and use different geographic evidence.

### 1. Continue recent building and subtract losses

B25034 counts 33,803 homes built in 2020 or later in the pooled 2019–23 sample. We approximate uniform construction and equal weights by survey year. A respondent at the midpoint of each survey year could observe 0, 0.5, 1.5, 2.5 or 3.5 years of that construction respectively. Their mean is 1.6 years.

- Gross additions = 5 × recent homes ÷ 1.6.
- Losses = 5 × starting homes × annual loss rate.
- Baseline = gross additions − losses.

The loss rate applies to starting stock each year without compounding. A county can lose more homes than it adds. A single rate cannot represent variations in demolition, disaster losses or mobile-home turnover. The ACS construction count is a proxy for recently built stock, so annualizing it carries survey and timing error.

### 2. Screen existing single-family homes for ADUs

**Policy.** Allow one detached or semi-detached ADU of at least 600 square feet on existing single-family parcels without extra parking. The screen models owner-occupied homes because financing inputs describe owners. Attached and detached in the physical screen refer to the existing primary home. The model does not establish parcel-level legal eligibility.

1. Estimate space on 50% of detached and 10% of attached owner-occupied homes. Across 3,398,538 such homes, 1,424,717 pass this physical screen.
2. A 600-square-foot unit at $600 per square foot costs $360,000. Amount borrowed is the larger of zero and financed share × cost minus the subsidy. At 90% financing and no grant this gives $324,000.
3. With principal P, monthly rate r and n payments, the payment is P × r ÷ (1 − (1 + r) raised to −n). At zero interest use P ÷ n. The benchmark payment is about $2,610 per month. Annual income needed is 12 × payment ÷ 45%, or about $69,603. This simplified screen does not include the owner’s other payments.
4. Available borrowing capacity as a share of value equals the combined loan limit minus the assumed remaining balance fraction times the local share of owners with a mortgage. Divide borrowing by this capacity to estimate the required home value. Where capacity is nonpositive and borrowing is needed, the equity screen fails. If mortgage data are missing, the model can substitute 60% from the original design. No substitution is needed for complete published county rows. A reported zero stays zero.
5. Fit a log-normal value distribution. Use the log median as center and the difference of the upper and lower log quartiles divided by 1.349 as spread. The eligible share is the area above the required value. Equal quartiles collapse to a single value. For income, interpolate within owner income brackets. Treat income as uniform within each bracket and cap the open $150,000-plus bin at $250,000.
6. Multiply homes with space by both eligible shares, assuming independence, then by incremental uptake. About 89,505 pass the modeled screens. At 2% this yields 1,790 extra homes.

High income and high equity may be correlated. Statewide ACS summaries cannot identify which owners meet both screens. For any two shares A and B, the possible overlap lies between the larger of zero and A + B − 1, and the smaller of A and B. Our product sits inside those bounds. Treat the funnel as an estimate of capacity, with no claim of individual loan eligibility.

### 3. Translate density near major stations into homes

**Policy.** Permit enough additional height or floor area near major stations for three dwellings where there was one. The scenario counts only the two net additional homes on a redeveloped lot. Actual building envelopes, current zoning, parking, setbacks and financing are unknown.

A major stop is a tram, streetcar, light rail, subway, metro or rail location identified by GTFS route type 0, 1 or 2. Fixed rail infrastructure is a consistent way to describe a station using the available data. It excludes high-frequency bus corridors and may include infrequent rail. We exclude entrances, internal nodes and boarding areas, group platforms by feed and parent station or stop ID, then combine nearby station representatives within 80 meters in each county. That short-walk threshold is a team approximation. It can combine different stations or split large ones.

With N stations, land area A in square kilometers and radius d in kilometers, estimate the nearby share as **1 − exp(−N × π × d² ÷ A)**. Multiply miles by 1.609344. This random-placement formula limits coverage to 100% and approximates overlap. It treats lots as uniformly distributed. It can overstate coverage where stations cluster and miss homes close to a station across a boundary.

Count both renter- and owner-occupied single-family structures, plus vacant units in those structure categories. Treat one housing unit as one potential lot. Multiply those homes by the nearby share, extra units and incremental redevelopment. The model estimates roughly 529,635 nearby lots. Two extra homes on 1% of them yield 10,593 additions.

Eight counties have 583 qualifying locations. Another 46 have stop records but no qualifying station. Thirteen counties containing 230,349 homes have no observed records. Their transit increment is unavailable. The comparison includes their baseline and makes no extrapolation of extra homes to them.

### 4. Estimate the effect of halving fees

**Policy.** Reduce total development fees across all major categories from $50,000 to $25,000 per unit. The model measures only the rental channel. Sales prices and costs for owner-occupied developments are unavailable.

Start with a county permit valuation per unit for buildings with five or more units if the county authorized at least 20 such units in five years. The [team’s threshold](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/R/bps_hard_cost.R#L14-L62) reduces reliance on very small samples. Otherwise use all local building types, then the state and finally the national estimate. This avoids a missing cost at the expense of changing the building mix.

- Cost before reform = valuation proxy × cost multiplier + other soft costs + $50,000. Deduct $25,000 for the reform.
- Required annual return = cap rate + development premium. At the defaults it is 7%.
- Annual net operating income = 12 × monthly contract rent × occupancy × (1 − operating expense share).
- Break-even monthly rent = cost × required return ÷ [12 × occupancy × (1 − expense share)].
- Estimate the share of cash rents above each threshold by linear interpolation in B25056. Exclude no-cash-rent units. Cap the open $3,500-plus bracket at $5,000.
- Opportunity pool = projected gross additions × renter share of occupied homes × rental opportunity multiplier. Treat this as a comparison pool of potential projects in unit equivalents, scaled to the current market.
- Added homes = pool × (share clearing the new threshold − share clearing the old threshold).

The difference of shares is bounded by one and remains meaningful when no observed rents clear the old threshold. A wholly missing rent distribution is different. The estimate is unavailable when a positive pool has no usable rent evidence. We do not observe a pipeline, developer behavior or newly constructed unit rents. One new feasible opportunity is assumed to yield one additional completed unit during the horizon.

In Philadelphia County the permit proxy is $149,059. Break-even rent falls from $1,880 to $1,644. The eligible share rises from 13.9% to 20.5%. Multiplying the unrounded change by the approximately 6,574-unit pool gives 435 additional homes.

## Sensitivity notes

For each policy vary one setting at a time, holding others and the baseline fixed. Recalculate the statewide sum at each common setting. Include the current estimate and tested endpoints. For the fee calculation, also test interior settings where either rent threshold crosses a bracket boundary in any county. Between successive crossings the total is linear in the changing input or its reciprocal, so it cannot have a larger interior peak there. The tornado chart orders inputs by the absolute difference between endpoint results. An interior peak may extend beyond those endpoints.

- Annual losses of 0.1% to 0.3% move baseline growth from 76,736 to 18,939.
- ADU cost of $300 to $750 per square foot moves additions from 9,588 to 808. Increasing uptake from 2% to 3% alone puts ADUs above the default fee effect.
- Transit redevelopment of 0.5% to 2% moves additions from 5,296 to 21,185. Combining the lower rate with a quarter-mile radius gives 2,150, below the default fee effect.
- Moving permit valuations from 75% to 125% gives 4,088 to 1,261 extra homes. Scaling the assumed proposal pool from 0.5 to 1.5 times its starting value gives 1,266 to 3,798.

Thirty-six counties use their multifamily proxy. Thirty use all building types. Cameron has no authorized units in the annual files and uses the $139,252 statewide proxy. Zero permits recorded cannot establish zero construction. The 31 fallback counties represent 10,019 of 151,882 authorized units. In Carbon County, 17 multifamily units imply $149,348 each, below the sample minimum. Its all-type proxy is $281,100. Switching to the small sample changes the county fee effect from zero to about half a unit. The [policy comparison](POLICY_SCENARIO_COMPARISON.md) shows the statewide effect of such substitutions.

## Historical check and known limitations

Apply the same baseline rule to the 2014–18 ACS using homes built since 2014 and 2.5 exposure years. Compare with the change in total housing units between the 2014–18 and 2019–23 ACS periods. The earlier stock was 5,673,599 homes and the recent-build count was 46,795. The model predicted 36,854 net additions. The later stock estimate was 106,064 higher, a shortfall of 69,210 homes or 1.22 percentage points of starting stock.

Each county has equal weight in the following comparison. A county is rural when at least half its population was rural in 2020. Error is predicted minus observed growth in percentage points. Mean absolute error ignores the sign. The no-change comparison always predicts zero growth.

| Group | Counties | Mean signed error | Mean absolute error | No-change absolute error |
| --- | --- | --- | --- | --- |
| Urban | 32 | −0.53 | 2.30 | 2.83 |
| Rural | 35 | +4.61 | 4.86 | 4.69 |

The model did better than no change in urban counties and slightly worse in rural counties. Equal county weights give small counties more influence than in statewide housing totals. This single comparison tests a historical baseline. It cannot validate a policy response. We apply no correction fitted to these errors.

The ranges omit correlated market shocks, survey margins of error, changes in land price, construction labor constraints and displaced investment. A different station definition, stronger cost evidence or a different estimate of already-permitted development could change the ranking.

## Intended users and appropriate uses

State policy staff, local planners and community advocates can compare the assumptions, identify where local evidence is thin and prioritize follow-up studies. Before proposing a program, verify current zoning near Philadelphia stations, collect local ADU bids and test the fee calculation against actual proposals. The estimates are unsuitable for parcel approvals, individual lending, fiscal commitments, affordability claims or promises of future production.
