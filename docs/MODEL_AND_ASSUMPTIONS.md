# Model & Assumptions Overview

**In one sentence:** the tool estimates how many homes a place will gain each year for five years as its population grows, then how many more it might gain under one of three housing policies. Every number is one of two kinds, and the tool labels them on screen:

- **From data** (yellow): calculated from public data for the place you picked.
- **You set** (blue): an assumption. We chose a starting value, and you can change it in step 5.

# Purpose and Scope

**Question:** how many net new homes could a state, county or city gain each year from 2024 to 2028, and how much could one policy change that? **For:** state and local policymakers, planners and housing advocates. **Where:** any US state, county, or city/town (Census county subdivision). The map also shows census tracts. The tool opens on the whole state of Pennsylvania, and the place is always named above the results.

**Scenarios:**

| Scenario | What changes |
| --- | --- |
| Baseline | Nothing. Building follows population growth, minus the homes lost each year. |
| Accessory Dwelling Units (ADUs) | One ADU is allowed on lots with a single-family building. ADUs are at least 600 sq ft, with no extra parking required. |
| Transit-Oriented Density | Lots near major transit stops may hold more homes. |
| Development Fee Reduction | Development fees fall by half, from $50,000 to $25,000 per home. |

These names and definitions come from the challenge brief. **Out of scope:** rents and prices, who lives in the new homes, combined policies, and years beyond five.

# Data Sources and Cleaning Steps

## Where each number comes from

| What you see | Source | Table or series | How it gets into the tool |
| --- | --- | --- | --- |
| Homes today | [American Community Survey (ACS)](https://www.census.gov/programs-surveys/acs), 2019–2023 | B25001 | Live, Census API |
| Population and its growth | ACS 2014–2018 and 2019–2023 (and 2009–2013 for the accuracy check) | B01003 | Live, Census API |
| Homes lost ÷ all homes, by region | [American Housing Survey (AHS), Components of Inventory Change 2015–2017](https://www.huduser.gov/PORTAL/datasets/cinch/cinch15/National-Report.pdf), HUD | Forward- and Backward-Looking Table A | Typed into `main.js` (`AHS`) |
| Permit value per apartment (hard costs) | [Building Permits Survey (BPS)](https://www.census.gov/construction/bps/), Census, 2021–2025 combined | Permit value ÷ homes permitted, buildings with 5 or more homes | `data/bps_hard_cost.json` |
| Cost to build one ADU | BPS, 2021–2025 combined | Permit value ÷ homes permitted, single-family homes | `data/bps_single_family.json`, made by `R/bps_single_family.R` |
| ADU loan rate | Bankrate home equity line rate, through [FRED](https://fred.stlouisfed.org/series/BRMHELOC01) | BRMHELOC01, week of November 11, 2026 | `data/fred.json`, made by `R/fred.R` |
| Construction price changes | [FRED](https://fred.stlouisfed.org/) | [WPUIP231120](https://fred.stlouisfed.org/series/WPUIP231120), inputs to multifamily construction | `data/fred.json`, made by `R/fred.R` |
| Development fees and the 50% cut | Challenge brief | – | Typed in step 5 |
| Philadelphia lots | [OpenDataPhilly](https://opendataphilly.org/datasets/philadelphia-properties-and-assessment-history), Office of Property Assessment | `opa_properties_public` | Live, city service |
| Philadelphia building outlines | [OpenDataPhilly building footprints](https://opendataphilly.org/datasets/building-footprints/) | `LI_BUILDING_FOOTPRINTS` | Live, city service |
| Buildings around uploaded lots | [USA Structures](https://gis-fema.hub.arcgis.com/pages/usa-structures), FEMA and Oak Ridge National Laboratory | `USA_Structures_View` | Live, map service |
| Transit stops | [National Transit Map Stops](https://geodata.bts.gov/datasets/national-transit-map-stops/explore), US DOT | All stops in the state, with their type (bus, rail, subway and so on) | Live, map service |
| Home values, mortgages, owner incomes | ACS 2019–2023 | B25076–B25078, B25081, B25118, B25032 | Live, Census API |
| Rents, and the share of homes that are rented | ACS 2019–2023 | B25056, B25032 | Live, Census API |
| Rural or urban county | 2020 Decennial Census | P2 | Live, Census API |
| Map shapes | Census, through us-atlas (counties) and TIGERweb (tracts, cities, Connecticut) | – | Live |

FRED is a saved file because browsers can't call it directly. Run `Rscript R/fred.R` to refresh it. Full provenance and licensing: [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

## Cleaning steps

- **Missing ACS values:** the Census marks these with negative codes. We treat them as missing, not as numbers.
- **Construction costs** are put in 2023 dollars to match ACS rents. The permits cover 2021–2025, and their average FRED price level (148.0) is almost the same as 2023 (147.9), so no change is needed now.
- **County permit values are not used for the fee scenario.** Some of them are house costs, because the county had no apartment permits. We use the state average instead. The ADU scenario does use county values, because most counties permit plenty of houses.
- **Transit stops** within about 200 meters count as one place, because each platform and each side of the street is its own row.
- **Philadelphia lots:** we use single-family properties with a lot size on record. The tool never requests owner names.
- **Counties with changed boundaries** (including all of Connecticut) are left out of the accuracy check.

# Core Assumptions and Their Rationale

## Baseline: new homes follow population

| Assumption | Value | Rationale | Source |
| --- | --- | --- | --- |
| New homes per person added | Homes today ÷ people today | New people need homes at the rate people use them now | ACS 2019–2023 |
| Population growth | The place's own growth between the two ACS periods. Users can type another rate. | The most recent growth the ACS measured | ACS 2014–2018 and 2019–2023 |
| Places that are losing people | No new homes in the baseline | Fewer people need fewer homes | Our choice |

**Example:** Pennsylvania has 5,779,663 homes and 12,986,518 people, or 0.445 homes per person. Its population grew 0.30% a year, which is about 39,400 people in the first year. 39,400 × 0.445 = about 17,500 new homes that year.

## Homes lost

Loss rate = AHS homes lost ÷ AHS total homes. Both numbers come from the same survey. Users can type their own rate instead.

| Region | Homes lost for good, 2 yrs | Older homes added back | All homes | Lost per year |
| --- | --- | --- | --- | --- |
| Northeast | 207,600 | 84,400 | 23,783,100 | 0.26% |
| Midwest | 201,200 | 90,200 | 29,552,500 | 0.19% |
| South | 447,000 | 256,800 | 51,890,500 | 0.18% |
| West | 135,200 | 71,600 | 29,563,900 | 0.11% |

We subtract homes added back because a mobile home that moves, or a house split in two, is counted as lost in one row and added in another.

## Policy scenarios

You can change these in step 5, except the loan terms marked "fixed". **Sourced** means the value matches a published figure. **Checked** means we chose it and compared it with one. **Judgment** means we found no source.

| Assumption | Value | Status | What the evidence says |
| --- | --- | --- | --- |
| ADU size | 600 sq ft | Challenge brief | Used only in the lot check. The brief sets 600 sq ft as the minimum. New California ADUs average 615 sq ft ([UC Berkeley, 2021](https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf)) |
| Cost to build one ADU | BPS permit value of a single-family home; Pennsylvania is $300,611 | Data, likely high | We found no public data on ADU costs in every state, so we use a full house as a stand-in. For comparison, the California median was $250 per sq ft in 2021, or $150,000 for 600 sq ft ([UC Berkeley](https://ternercenter.berkeley.edu/blog/cci-adu-survey)). |
| Share paid in cash | 20% | Checked | The owner borrows the other 80%. Most owners mix the two: in a California survey of ADU owners, 53% used cash and 43% used bank loans ([UC Berkeley, 2021](https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf)). No source gives the exact split. Users can change it. |
| ADU loan rate | 7.49% | Data | Average home equity line, week of November 11, 2026 ([Bankrate, from FRED](https://fred.stlouisfed.org/series/BRMHELOC01)) |
| Years to repay | 20 | Sourced | Home equity lines are often repaid over 10 or 20 years after the borrowing period ends ([CFPB](https://www.consumerfinance.gov/ask-cfpb/what-is-a-heloc-en-107/)). We use the longer one. Users can change it. |
| Payment limit (fixed) | 45% of income | Sourced | Fannie Mae's top limit for manually reviewed loans ([Selling Guide B3-6-02](https://selling-guide.fanniemae.com/sel/b3-6-02/debt-income-ratios)) |
| Mortgage already owed (fixed) | 50% of value, for owners with a mortgage | Checked | Works out to about 30% of all home value. Owners' equity was about 71% in 2023, so about 29% was owed ([FRED, HOEREPHRE](https://fred.stlouisfed.org/data/HOEREPHRE)). |
| Borrowing limit (fixed) | All loans up to 85% of home value | Sourced | Lenders typically allow all loans on a home to reach 85% of its value ([Experian](https://www.experian.com/blogs/ask-experian/how-much-can-i-borrow-with-heloc/), [CBS News](https://www.cbsnews.com/news/how-much-equity-can-you-borrow-with-a-heloc)) |
| Able owners who build | 2% in 5 years | Checked | Los Angeles, the high end, has about half a million single-family parcels ([UCLA](https://escholarship.org/uc/item/2wh204vz)) and permitted just over 25,000 ADUs from 2017 to 2022 ([Crosstown](https://xtown.la/2022/09/20/adus-los-angeles-housing-numbers/)), about 5% of lots in 5½ years. Permissive cities outside California issue about a third as many ADU permits: 26 per 100,000 residents in 2025, against 81 overall ([Pew, 2026](https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply)). A third of 5% is about 1.7%. Our 2% applies only to owners who pass the money screens, so it is cautious. |
| Lots that fit an ADU | 50% detached, 10% attached | Checked | 51% of Philadelphia's 432,647 single-family lots, mostly rowhouses, have 600 sq ft of open land (this tool's lot check). Ours give 41.9% statewide. |
| Major transit stops | Rail, subway, light rail and trolley stops | Our choice | California law counts rail and bus rapid transit stations as major stops ([San Mateo County summary](https://www.smcgov.org/node/392520/)). The National Transit Map shows each stop's type but not how often service runs, so we leave buses out. Users can include them. |
| Distance from transit | 0.5 mile | Sourced for rail | US DOT uses a half mile for rail and a quarter mile for bus rapid transit ([FHWA](https://www.fhwa.dot.gov/ipd/value_capture/vcsp/business_economic_case_primer/appendix_b.aspx)). This is generous if you include bus stops. |
| Extra homes per lot | 2 | Checked | Three homes per lot, the minimum Auckland allowed on most of its single-house lots ([study](https://pmc.ncbi.nlm.nih.gov/articles/PMC12345887)) |
| Lots redeveloped | 1% in 5 years | Checked: cautious | With 2 extra homes per lot, this adds about 0.4% a year near transit. Seattle's rezoned areas grew about 2.5% a year, and other cases 1% to 2.5% ([UCLA Lewis Center](https://www.lewis.ucla.edu/2025/07/30/95-low-rise-multifamily-with-tobias-peter)). |
| Soft costs (development fees) | $50,000 per home | Challenge brief | Planning, environmental review, building and impact fees |
| Fee reduction | 50%, so $25,000 per home | Challenge brief | – |
| Hard costs (construction) | BPS permit value per home; Pennsylvania is $139,252 | Data | The Census defines it as the [estimated value of the building shown on the permit](https://census.gov/construction/bps/faqs/def_faq.html) |
| Land | 15% of total cost | Checked | Land is roughly 10% to 20% for a typical mid-rise project ([Brookings](https://www.brookings.edu/articles/making-apartments-more-affordable-starts-with-understanding-the-costs-of-building-them/)) |
| Market cap rate | 5.5% | Checked | US apartment average was 5.8% in early 2026 ([CBRE](https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf)) |
| Extra return developers need | 1.5 points | Sourced | Developers usually aim for 1.5 to 2 points ([MMCG](https://www.mmcginvest.com/post/from-pro-forma-to-value-converting-development-cash-flows-into-a-defensible-feasibility-study), an industry source) |
| Homes occupied | 95% | Sourced | US apartment vacancy was 4.8% in early 2026 (CBRE, above) |
| Operating cost | 35% of rent | Checked | With 95% occupancy this leaves 62% of rent as income. The industry average was 60% in 2021 ([NAA](https://www.naahq.org/sites/default/files/2022-10/2021%20Income_Expense%20IQ%20Executive%20Summary.pdf)). |

**Ways to set the assumptions.** Step 5 also lists ready-made choices, such as a $25,000 ADU grant or faster permitting. These are not separate policies or models. Each one changes the numbers in the table above, and the tool shows which ones. The sizes are our placeholders, not researched values.

# Methodological Approach

```text
Pick a place ──> ACS population and homes today ──> homes built each year ─┐
                 AHS homes lost ÷ all homes ──────> homes lost each year ──┤
Pick a policy ─> step 5 values ─────────────────────> homes it adds ───────┴─> homes each year, 2024–2028
```

**1. Baseline, one year at a time**

```text
people added this year = population at the start of the year × growth rate
new homes this year    = people added × (homes today ÷ people today)
homes lost this year   = homes at the start of the year × (AHS homes lost ÷ AHS all homes)
homes at year end      = homes at the start + new homes + homes from the policy − homes lost
percent change         = homes at year end ÷ homes at the start − 1
```

If population is shrinking, new homes are zero. If the older ACS has no number for a place, it uses its county's growth rate, or its state's. **The accuracy check** starts from the 2014–2018 ACS. It measures each county's growth from 2009–2013 to 2014–2018, predicts the change in homes, and compares that with the 2019–2023 ACS. It uses nothing from the years it predicts. The tool's percent change is **per year**. The five-year total is shown below it.

**2. ADUs**

```text
homes added = lots that fit an ADU
            × share of homes worth enough to borrow against
            × share of owners who earn enough to repay
            × share of able owners who build
```

These are spread evenly over the five years.

```text
amount borrowed   = cost of one ADU × (1 − share paid in cash) − any grant
monthly payment   = a level payment at the loan rate over the years to repay
income needed     = 12 × monthly payment ÷ 45%
home value needed = amount borrowed ÷ (85% − 50% × share of owners with a mortgage)
```

**Cost of one ADU.** We use the county's average permit value for a single-family home if the county permitted at least 100 of them in five years. Otherwise we use the state's. We also use the state's if a county's average is under $50,000, because that is too low to be real. **Pennsylvania, step by step:** an ADU costs $300,611. The owner pays $60,122 in cash and borrows $240,489. At 7.49% over 20 years, that is $1,936 a month, so the owner needs an income of about $51,600 and a home worth about $431,800.

#### Step 1: Estimate the number of physically suitable homes

We use ACS B25032 to identify the number of owner-occupied single-family detached and attached housing units in each geography. Parcel data, where available, is used only in the separate lot check and does not change this result. We use the following assumptions to estimate the proportion of homes that could physically accommodate an ADU:

| Housing type | Assumed share physically suitable | Source |
|---|---:|---|
| Owner-occupied single-family detached | 50% | Model assumption |
| Owner-occupied single-family attached | 10% | Model assumption |

We assume detached homes are more likely to have sufficient space for an ADU than attached homes. The general formula is:

$N_{\text{physical}} = (N_d \times s_d) + (N_a \times s_a)$

Where: $N_d$ = Number of owner-occupied single-family detached homes · $N_a$ = Number of owner-occupied single-family attached homes · $s_d$ = Proportion of detached homes physically suitable for an ADU · $s_a$ = Proportion of attached homes physically suitable for an ADU

Applying this methodology across Pennsylvania:

| Metric | Housing units |
|---|---:|
| Total owner-occupied single-family homes | 3,398,538 |
| Estimated physically suitable homes | 1,424,717 |
| Proportion passing the physical suitability screen | 41.9% |

This represents our initial pool of potential ADU opportunities, before accounting for homeowners' financial capacity or willingness to build.

#### Step 2: Calculate ADU construction cost and financing requirement

We use the BPS permit value of a single-family home as the cost of one ADU (\$300,611 in Pennsylvania). Below, we show it as a cost per square foot of a 600 sq. ft. ADU.

| Input | Default value | Source |
|---|---:|---|
| ADU floor area | 600 sq. ft. | Challenge specification |
| Construction cost per square foot | \$501 | BPS single-family permit value for Pennsylvania (\$300,611) ÷ 600 sq. ft. |
| Share of construction cost financed | 80% | Model assumption (20% paid in cash) |
| Construction subsidy | \$0 | Adjustable policy input |

The total construction cost is calculated as:

$C_{\text{ADU}} = A \times c$

Where: $A$ = ADU floor area in square feet · $c$ = Construction cost per square foot

Using our benchmark assumptions:

$C_{\text{ADU}} = 600 \times 501 \approx 300,611$

We then calculate the amount the homeowner would need to borrow, accounting for any available construction subsidy.

$P = \max(0, f \times C_{\text{ADU}} - S)$

Where: $P$ = Required loan principal · $f$ = Proportion of construction cost financed · $S$ = Available construction subsidy

| Calculation | Benchmark scenario | Illustrative grant scenario |
|---|---:|---:|
| ADU construction cost | \$300,611 | \$300,611 |
| Share of construction cost financed | 80% | 80% |
| Financing requirement before subsidy | \$240,489 | \$240,489 |
| Construction subsidy | \$0 | \$25,000 |
| Required loan principal | \$240,489 | \$215,489 |
| Assumed homeowner cash contribution | \$60,122 | \$60,122 |

The maximum function prevents the required loan principal from becoming negative if the subsidy exceeds the financing requirement. Construction cost is adjustable, allowing users to test alternative construction methods and local market conditions. ADU size is used only in the lot check.

#### Step 3: Estimate home equity and available borrowing capacity

We use ACS B25081 to determine the proportion of homeowners with and without existing mortgages in each geography. However, the ACS does not provide information on outstanding mortgage balances or the amount of home equity available to individual homeowners. To estimate available borrowing capacity, we use the following inputs:

| Input | Default value | Source |
|---|---:|---|
| Maximum combined loan-to-value (CLTV) ratio | 85% | Model assumption |
| Outstanding mortgage balance as a percentage of home value, among homeowners with mortgages | 50% | Model assumption |
| Percentage of homeowners with existing mortgages | Varies by geography | ACS B25081 |
| Mortgage prevalence fallback if data are missing | 60% | Model assumption |

The combined loan-to-value ratio represents the maximum proportion of a property's value that a homeowner can borrow against, including both existing and additional mortgage debt. Under our assumptions:

- Homeowners without mortgages can borrow up to 85% of their property value.
- Homeowners with mortgages can borrow an additional 35% of their property value (85% - 50%).

**Step 3a: Calculate the weighted average available borrowing capacity**

We calculate a weighted average borrowing capacity based on the proportion of homeowners with and without mortgages in each geography. For example, in a county where 60% of homeowners have existing mortgages:

| Homeowner category | Share of homeowners | Available borrowing capacity |
|---|---:|---:|
| Without a mortgage | 40% | 85% |
| With a mortgage | 60% | 35% |

The general formula is:

$B = (1-m) \times L + m \times (L-b)$

This can be simplified to:

$B = L - (m \times b)$

Where: $B$ = Weighted average available borrowing capacity · $m$ = Proportion of homeowners with existing mortgages · $L$ = Maximum combined loan-to-value ratio · $b$ = Assumed outstanding mortgage balance as a proportion of home value among homeowners with mortgages

Using the example above:

$B = (0.40 \times 0.85) + (0.60 \times 0.35) = 0.55$

We therefore assume that homeowners in this county can, on average, borrow an additional 55% of their property value. Where mortgage prevalence data are missing, the model may substitute a default mortgage prevalence of 60%. However, the Pennsylvania county benchmark dataset contains complete mortgage prevalence observations and does not require this substitution.

**Step 3b: Calculate the minimum property value required to finance an ADU**

We divide the required ADU loan amount by the estimated available borrowing capacity to determine the minimum property value required.

| Calculation | Example |
|---|---:|
| ADU construction cost | \$300,611 |
| Share of construction cost financed | 80% |
| Required loan amount (assuming no subsidy) | \$240,489 |
| Estimated available borrowing capacity | 55% |
| Minimum required property value | \$437,253 |

The general formula is:

$V_{\min} = \frac{P}{B}$

Where: $V_{\min}$ = Minimum required property value · $P$ = Required ADU loan amount · $B$ = Weighted average available borrowing capacity

Using the example above:

$V_{\min} = \frac{240,489}{0.55} \approx 437,253$

If additional financing is required but the estimated available borrowing capacity is zero or negative, no homeowners pass the equity eligibility screen. This can occur if assumed existing mortgage debt equals or exceeds the maximum borrowing limit.

**Step 3c: Estimate the distribution of home values**

We use three ACS tables to estimate the distribution of home values within each geography.

| ACS table | Variable |
|---|---|
| B25076 | Lower quartile (25th percentile) home value |
| B25077 | Median (50th percentile) home value |
| B25078 | Upper quartile (75th percentile) home value |

These tables provide three points in the home value distribution, rather than a complete distribution of individual property values. For example, consider a hypothetical county with the following home values:

| Percentile | Home value |
|---|---:|
| 25th percentile | \$200,000 |
| 50th percentile | \$350,000 |
| 75th percentile | \$500,000 |

Based on these observations, we know that approximately:

- 25% of homes are valued below \$200,000.
- 50% of homes are valued below \$350,000.
- 75% of homes are valued below \$500,000.
- 25% of homes are valued above \$500,000.

However, these data do not directly tell us what percentage of homes are valued above our required threshold of \$437,253. To estimate this percentage, we fit a log-normal distribution using the three published quartiles. We use a log-normal distribution because property values are positive and can have a right-skewed distribution, with a relatively small proportion of particularly high-value properties. The center of the distribution is calculated as:

$\mu = \ln(Q_{50})$

The spread of the distribution is calculated as:

$\sigma = \frac{\ln(Q_{75})-\ln(Q_{25})}{1.349}$

Where: $Q_{25}$ = Lower quartile home value · $Q_{50}$ = Median home value · $Q_{75}$ = Upper quartile home value · $\mu$ = Mean of log-transformed home values · $\sigma$ = Standard deviation of log-transformed home values · $1.349$ = Distance between the 25th and 75th percentiles of a standard normal distribution

Where the lower and upper quartiles are equal, the distribution reduces to a single value rather than a continuous distribution. This methodology allows us to estimate the proportion of homes above any required property value threshold, even when that threshold is not directly published in the ACS.

**Step 3d: Calculate the proportion of homeowners with sufficient equity**

Using the estimated home value distribution, we calculate the proportion of homeowners whose property values meet or exceed the minimum required property value. For a continuous log-normal distribution:

$p_{\text{equity}} = 1-\Phi\left(\frac{\ln(V_{\min})-\mu}{\sigma}\right)$

Where: $p_{\text{equity}}$ = Estimated proportion of homeowners with sufficient home equity · $\Phi$ = Cumulative distribution function of the standard normal distribution · $V_{\min}$ = Minimum required property value

In the hypothetical county above, approximately 37.2% of homeowners would have properties valued at or above the required \$437,253 threshold under the fitted distribution. This proportion is subsequently used as the home equity eligibility factor in the ADU model. The estimate represents potential equity-based borrowing capacity, rather than the proportion of homeowners who would necessarily receive loan approval.

#### Step 4. Estimate household income eligibility

In addition to having sufficient home equity, homeowners must have enough income to support the monthly payments associated with an ADU construction loan. We estimate the income required to support the loan using the following assumptions:

| Input | Default value | Source |
|---|---:|---|
| Required loan principal | \$240,489 | Calculated in Step 2 |
| Annual borrowing interest rate | 7.49% | Bankrate home equity line rate, through FRED |
| Loan duration | 20 years | CFPB |
| Maximum incremental loan payment as a percentage of gross household income | 45% | Model assumption |

**Step 4a: Calculate the monthly loan payment**

We assume the ADU loan is repaid through fixed monthly payments over the specified loan duration. The monthly loan payment is calculated using the standard loan amortization formula:

$PMT = \frac{P \times r}{1-(1+r)^{-n}}$

Where: $PMT$ = Monthly loan payment · $P$ = Loan principal · $r$ = Monthly interest rate, calculated as the annual interest rate divided by 12 · $n$ = Total number of monthly loan payments

Using our benchmark assumptions:

| Calculation | Value |
|---|---:|
| Loan principal | \$240,489 |
| Annual interest rate | 7.49% |
| Monthly interest rate | 0.624% |
| Loan duration | 20 years |
| Number of monthly payments | 240 |
| Estimated monthly payment | \$1,936 |

At a zero interest rate, we calculate the monthly payment by dividing the loan principal by the number of monthly payments:

$PMT = \frac{P}{n}$

This allows the model to accommodate scenarios involving interest-free financing.

**Step 4b: Calculate the minimum annual household income**

We assume that homeowners must be able to make the additional ADU loan payment without that payment exceeding 45% of their gross household income. The minimum annual household income is calculated as:

$I_{\min} = \frac{12 \times PMT}{d}$

Where: $I_{\min}$ = Minimum required annual household income · $PMT$ = Monthly ADU loan payment · $d$ = Maximum proportion of gross household income allocated to the additional ADU loan payment

Using our benchmark assumptions:

| Calculation | Value |
|---|---:|
| Monthly ADU loan payment | Approximately \$1,936 |
| Annual ADU loan payments | Approximately \$23,231 |
| Maximum payment-to-income ratio | 45% |
| Minimum required annual household income | Approximately \$51,624 |

Therefore, under our benchmark financing assumptions, homeowners would need an annual household income of approximately \$51,624 to pass the income eligibility screen. This is a simplified incremental payment-to-income calculation, rather than a complete lender debt-to-income assessment. Existing mortgage payments, car loans, student loans and other household debt obligations are not included.

**Step 4c: Calculate the proportion of homeowners meeting the minimum income requirement**

We use ACS B25118, which provides the distribution of household income by housing tenure, to identify the number of owner-occupied households in each published income bracket. Unlike the home value methodology, which uses a fitted log-normal distribution, the income methodology uses the actual published income brackets and interpolates within them. For example, consider a hypothetical geography with the following owner household income distribution:

| Annual household income | Number of owner households |
|---|---:|
| Less than \$50,000 | 2,000 |
| \$50,000 - \$59,999 | 1,000 |
| \$60,000 - \$74,999 | 1,500 |
| \$75,000 - \$99,999 | 2,000 |
| \$100,000 - \$124,999 | 1,500 |
| \$125,000 - \$149,999 | 1,000 |
| \$150,000 or more | 1,000 |
| Total | 10,000 |

Using our minimum annual income requirement of approximately \$51,624:

- All households earning \$60,000 or more pass the income screen.
- All households earning less than \$50,000 fail the income screen.
- A proportion of households in the \$50,000 to \$59,999 bracket pass the income screen.

Because we do not know the individual incomes of households within each bracket, we assume that household incomes are uniformly distributed within the bracket. The proportion of households passing the screen within a partially eligible income bracket is calculated as:

$p_j = \frac{U_j-I_{\min}}{U_j-L_j}$

Where: $p_j$ = Proportion of households within income bracket $j$ passing the income screen · $U_j$ = Upper boundary of income bracket $j$ · $L_j$ = Lower boundary of income bracket $j$ · $I_{\min}$ = Minimum required annual household income

For the \$50,000 to \$60,000 income interval:

$p_j = \frac{60,000-51,624}{60,000-50,000} \approx 0.84$

We therefore estimate that approximately 84% of households within this income bracket pass the income eligibility screen.

| Income category | Households passing the screen |
|---|---:|
| Below \$50,000 | 0 |
| \$50,000 - \$59,999 | Approximately 838 |
| \$60,000 or more | 7,000 |
| Total eligible households | Approximately 7,838 |

In this hypothetical geography, approximately 78.4% of owner households would pass the income eligibility screen. For the highest published income bracket of \$150,000 or more, we assume an upper boundary of \$250,000. This allows us to interpolate within the highest income bracket when the required income exceeds \$150,000. This upper boundary is a modeling assumption rather than an observed maximum household income. The resulting proportion of eligible households is used as the income eligibility factor in the ADU model, denoted by $p_{\text{income}}$.

#### Step 5: Combine physical and financial eligibility

We combine the physical suitability, home equity and household income screens to estimate the number of homeowners who could potentially construct and finance an ADU. The general formula is:

$N_{\text{eligible}} = N_{\text{physical}} \times p_{\text{equity}} \times p_{\text{income}}$

Where: $N_{\text{eligible}}$ = Estimated number of physically and financially eligible homes · $N_{\text{physical}}$ = Estimated number of physically suitable homes from Step 1 · $p_{\text{equity}}$ = Proportion of homeowners passing the home equity screen from Step 3 · $p_{\text{income}}$ = Proportion of homeowners passing the income screen from Step 4

**Rationale for multiplying the eligibility shares**

The ACS provides aggregate distributions of property values and household incomes. However, the tables used in our model do not identify which individual homeowners simultaneously have sufficient home equity and income. For example, consider a geography where:

| Eligibility measure | Share of homeowners |
|---|---:|
| Sufficient home equity | 50% |
| Sufficient household income | 40% |

We multiply the two proportions as an approximation based on statistical independence, with the assumption that it is possible to be "house equity rich" and "income poor" and vice versa. In reality there is likely some correlation between income levels and house equity value.

$p_{\text{joint}} = p_{\text{equity}} \times p_{\text{income}}$

Using the example above:

$p_{\text{joint}} = 0.50 \times 0.40 = 0.20$

We therefore estimate that 20% of homeowners pass both financial eligibility screens. This produces an estimate within the mathematical bounds of the possible overlap, without automatically assuming the maximum possible overlap. For illustration, if a county had 10,000 physically suitable homes:

| Eligibility screen | Calculation | Estimated homes |
|---|---|---:|
| Physically suitable homes | Starting opportunity pool | 10,000 |
| Home equity eligibility | 10,000 x 50% | 5,000 |
| Combined financial eligibility | 5,000 x 40% | 2,000 |

Applying this methodology to Pennsylvania as a whole, approximately 219,832 homes pass the combined physical and financial eligibility screens.

#### Step 6: Estimate incremental ADU construction

Passing the physical and financial eligibility screens does not mean that a homeowner will necessarily construct an ADU. We therefore apply an incremental uptake rate to estimate the proportion of eligible homeowners who would construct an ADU over the five-year projection period.

| Input | Default value | Source |
|---|---:|---|
| Five-year incremental ADU uptake rate | 2% | Model assumption |

The general formula is:

$\Delta H_{\text{ADU}} = N_{\text{eligible}} \times u$

Where: $\Delta H_{\text{ADU}}$ = Additional ADUs constructed over five years · $N_{\text{eligible}}$ = Estimated number of physically and financially eligible homes · $u$ = Incremental five-year ADU uptake rate

Using the Pennsylvania benchmark results:

$\Delta H_{\text{ADU}} = 219,832 \times 0.02 \approx 4,397$

The uptake rate represents additional ADU construction attributable to the policy intervention, beyond construction activity already captured in the baseline. It is a cumulative five-year assumption, not an annual uptake rate. The 2% uptake rate is not empirically estimated using historical Pennsylvania ADU construction data. We therefore allow users to adjust this assumption to evaluate how different levels of homeowner participation would affect housing production.

#### Step 7: Calculate total housing production under the ADU scenario

The additional ADUs are added to the net housing production estimated in the baseline scenario.

$\Delta H_{\text{scenario}} = \Delta H_{\text{baseline}} + \Delta H_{\text{ADU}}$

The Pennsylvania benchmark results are summarized below.

| Calculation stage | Estimated housing units |
|---|---:|
| Total owner-occupied single-family homes | 3,398,538 |
| Homes passing the physical suitability screen | 1,424,717 |
| Homes passing combined physical and financial screens | 219,832 |
| Additional ADUs at 2% five-year uptake | 4,397 |
| Baseline net housing production over five years | 13,346 |
| Total net housing production under the ADU scenario (a few new ADUs are also lost within the five years) | 17,720 |

Under our benchmark assumptions, the ADU scenario increases five-year net housing production by approximately 32.8% relative to the baseline. We calculate the scenario for the state as a whole.

| Step | Homes |
| --- | --- |
| Owner-occupied single-family homes | 3,398,538 |
| With room for an ADU (50% of detached, 10% of attached) | 1,424,717 |
| Owners who have both the home value and the income (15.4%) | about 219,800 |
| Owners who build, at 2% | about 4,400 |

**Why only homes with an owner living there?** Our income and home value data describe homeowners. We check space and money before we apply the 2%, because being allowed or able to build an ADU does not mean an owner will. The 2% means ADUs built because of the policy, on top of the baseline, over all five years. **Why multiply the home value and income shares?** The ACS gives totals for an area, not matched records for each owner, so we can't see who passes both tests. Multiplying treats the two as unrelated. An owner can have a valuable home and a low income, or the reverse. In reality the two probably rise together to some degree, so the true overlap could be different. **The lot check (Philadelphia or your own file)** tests real lots one at a time. It does not change the result above it.

| Rule | A lot passes if |
| --- | --- |
| Our scenario | It has a single-family building and at least 600 sq ft of open land. Open land = lot size − (living area ÷ stories). If the house size is unknown, the lot must be 1,600 sq ft or more. |
| Philadelphia today | It is zoned RSA-5 or CMX-1, the building is detached or semi-detached, the lot is 1,600 sq ft or more, and the ADU is 800 sq ft or less ([L&I checklist](https://www.phila.gov/media/20220308130807/PZ_004_INF_Accessory-Dwelling-Unit-Checklist-rev-3.8.2022.pdf)) |

It then multiplies the lots that pass by the share of owners who live there, the share who can afford an ADU, and the share who build. Those shares are averages for the whole city. On the map, each lot is drawn as its building footprint, one ZIP code at a time. The footprints come from the city. A building goes with the lot at the same address, or the lot whose point falls inside it. A lot with no matching building is a dot. The footprints are for the map only. The test still uses living area ÷ stories. **Uploaded lots** get the same kind of map anywhere in the US if the file has latitude and longitude. The buildings come from FEMA's USA Structures. Each lot gets the building its point falls in, or the closest one within 25 meters, so a match can be wrong where buildings are close together. The map does not change the test. `examples/fake_lots_pittsburgh.csv` has 40 made-up lots for trying the upload. The lot sizes, addresses and zoning are invented and do not describe the real buildings under them.

**3. Transit-oriented density**

```text
homes added = single-family homes × share of land near a stop
            × extra homes per lot × share of lots redeveloped
share of land near a stop = 1 − e^(−major stop places × buffer area ÷ land area)
```

**City examples.** The tool also runs this for the 10 largest cities in the state you pick, using stops and land inside each city's limits. The second formula keeps overlapping buffers from being counted twice. It assumes stops are scattered at random.

**4. Development fee reduction**

```text
hard costs   = BPS permit value per home × FRED price change
soft costs   = development fees ($50,000 today, $25,000 with the policy)
land         = 15% of total cost, the same before and after
rent needed  = (land + hard + soft) × required return ÷ (12 × occupancy × (1 − operating cost))
homes added  = new homes each year × share of homes that are rented
             × (share of rents that pass the Yield on Cost cut off with fee reduction − share of rents that pass the Yield on Cost cut off without fee reduction)
```
#### Development Fee Reduction Scenario Calculations

#### Step 1: Determine the required developer return

We use yield on cost as the primary financial metric for determining whether a rental housing development is financially feasible. Yield on cost measures the annual stabilized net operating income (NOI) generated by a completed property relative to the total cost of developing it.

$YOC = \frac{NOI}{TDC}$

Where: $YOC$ = Yield on cost · $NOI$ = Annual stabilized net operating income · $TDC$ = Total development cost

Developers typically require a higher yield on cost than the capitalization rate of an existing, stabilized property to compensate for the additional risks associated with developing a new property. A capitalization rate, or cap rate, represents the annual net operating income of a property relative to its market value.

$CapRate = \frac{NOI}{V}$

Where $V$ is the market value of the property. We calculate the minimum required developer yield on cost by adding a development premium to the assumed market cap rate.

$YOC_{\text{required}} = CapRate + D$

Where: $YOC_{\text{required}}$ = Minimum required yield on cost · $CapRate$ = Assumed market capitalization rate · $D$ = Development premium

We use the following benchmark assumptions:

| Input | Default value | Source |
|---|---:|---|
| Market capitalization rate | 5.5% | Model assumption |
| Development premium | 1.5 percentage points | Model assumption |
| Required yield on cost | 7.0% | Calculated |

Using our benchmark assumptions:

$YOC_{\text{required}} = 5.5\% + 1.5\% = 7.0\%$

This means that, for every \$100,000 invested in developing a housing unit, the developer would require at least \$7,000 in annual stabilized net operating income. For example:

| Total development cost per unit | Minimum annual NOI required |
|---|---:|
| \$100,000 | \$7,000 |
| \$150,000 | \$10,500 |
| \$200,000 | \$14,000 |
| \$250,000 | \$17,500 |
| \$300,000 | \$21,000 |

Under this methodology, a development is considered financially feasible if its estimated yield on cost meets or exceeds the required yield of 7%. Both the market cap rate and development premium are adjustable inputs, allowing users to test different market conditions and developer return requirements. We use this simplified financial screening methodology rather than a full development underwriting model because detailed project-level cash flows, financing structures and developer return requirements are not consistently available across geographies.

#### Step 2: Estimate annual net operating income

We use ACS B25056 to obtain the distribution of monthly contract rents within each geography (as explained in baseline section). Contract rent represents the monthly rent agreed upon between the tenant and landlord. We use this measure as a proxy for the rental income that a newly constructed housing unit could generate. However, gross potential rental income does not represent the income available to the property owner after accounting for vacancy and operating expenses. We therefore use the following assumptions to estimate annual net operating income:

| Input | Default value | Source |
|---|---:|---|
| Monthly contract rent | Varies by geography and rent bracket | ACS B25056 |
| Stabilized occupancy rate | 95% | Model assumption |
| Operating expense ratio | 35% | Model assumption |

The occupancy rate accounts for periods during which a housing unit may be vacant and therefore not generating rental income. The operating expense ratio represents the proportion of effective rental income used to operate and maintain the property. Annual net operating income is calculated as:

$NOI = 12 \times R \times O \times (1-E)$

Where: $NOI$ = Annual net operating income per housing unit · $R$ = Monthly contract rent · $O$ = Stabilized occupancy rate · $E$ = Operating expense ratio

For example, consider a rental housing unit with a monthly rent of \$1,800.

| Calculation | Annual amount |
|---|---:|
| Monthly contract rent | \$1,800 |
| Annual potential rental income | \$21,600 |
| Vacancy loss at 5% | -\$1,080 |
| Effective annual rental income | \$20,520 |
| Operating expenses at 35% | -\$7,182 |
| Annual net operating income | \$13,338 |

The annual NOI is therefore:

$NOI = 12 \times 1,800 \times 0.95 \times (1-0.35)$

$$NOI = 13,338$$

Under our benchmark assumptions, a housing unit renting for \$1,800 per month generates approximately \$13,338 in annual net operating income. If the total development cost of this housing unit were \$200,000, its estimated yield on cost would be:

$YOC = \frac{13,338}{200,000} = 6.67\%$

Because this is below the required yield on cost of 7%, the development would not pass our financial feasibility screen. However, if development costs were reduced by \$25,000, the estimated yield on cost would increase to:

$YOC = \frac{13,338}{175,000} = 7.62\%$

The same housing unit would now pass the financial feasibility screen without requiring an increase in monthly rent. This illustrates the mechanism through which reducing development fees could make previously infeasible housing developments financially viable.

#### Step 3: Estimate development costs before and after fee reduction

We use Building Permits Survey (BPS) valuation data to estimate construction costs per housing unit (as explained in the data sources section). The construction cost proxy is calculated by dividing the total reported value of residential construction permits by the total number of housing units authorized over the 2021–2025 period. We prioritize valuations for residential buildings containing five or more units, where sufficient observations are available, because these buildings are more representative of multifamily rental housing development. Where insufficient local multifamily permit data are available, we use the broader building-type or geographic cost estimates described in the data sources section. We then incorporate additional development costs and the assumed development fee.

| Input | Default value | Source |
|---|---:|---|
| Construction cost per housing unit | Varies by geography | BPS permit valuation |
| Construction cost multiplier | 1.0 | Model assumption |
| Other soft costs per unit | \$0 | Adjustable model assumption |
| Existing development fee per unit | \$50,000 | Scenario assumption |
| Development fee reduction | 50% | Scenario assumption |
| Development fee savings per unit | \$25,000 | Calculated |

The construction cost multiplier allows users to adjust the BPS valuation proxy if they believe that permit valuations underestimate or overestimate actual construction costs. For example, applying a multiplier of 1.25 increases the estimated construction cost by 25%. Other soft costs can be entered separately to account for additional development expenses that may not be captured in the BPS valuation.

**Step 3a: Calculate development costs before fee reduction**

$TDC_{\text{before}} = (C_{\text{BPS}} \times M) + S + F$

Where: $TDC_{\text{before}}$ = Estimated development cost per unit before fee reduction · $C_{\text{BPS}}$ = Construction cost proxy per unit derived from BPS permit valuations · $M$ = Construction cost multiplier · $S$ = Additional soft costs per unit · $F$ = Existing development fee per unit

**Step 3b: Calculate development costs after fee reduction**

$TDC_{\text{after}} = TDC_{\text{before}} - \Delta F$

Where: $TDC_{\text{after}}$ = Estimated development cost per unit after fee reduction · $\Delta F$ = Development fee savings per unit

For example, Pennsylvania has an estimated construction cost proxy of \$139,252 per housing unit.

| Calculation | Before fee reduction | After fee reduction |
|---|---:|---:|
| BPS construction cost proxy | \$139,252 | \$139,252 |
| Construction cost multiplier | 1.0 | 1.0 |
| Additional soft costs | \$0 | \$0 |
| Land (15% of total cost) | \$33,397 | \$33,397 |
| Development fee | \$50,000 | \$25,000 |
| Total modeled development cost | \$222,649 | \$197,649 |

The development fee reduction decreases the modeled development cost by \$25,000 per unit, or approximately 11.2%. We apply the same benchmark fee reduction across geographies to provide a consistent policy scenario for comparison. The assumed \$50,000 development fee is not derived from a survey of actual local development fee schedules. It represents a hypothetical policy input that users can adjust. Similarly, the resulting development cost is a simplified proxy rather than a comprehensive project development budget.

#### Step 4: Calculate the minimum rent required for financial feasibility

Once we have estimated development costs and the minimum required developer return, we calculate the minimum monthly rent a housing unit would need to generate to pass the financial feasibility screen. We refer to this as the break-even rent. In this model, break-even rent does not mean the rent at which a property generates zero profit. It represents the minimum rent required to achieve the developer's assumed target yield on cost. We begin with our yield on cost formula:

$YOC = \frac{NOI}{TDC}$

Substituting our annual NOI calculation:

$YOC = \frac{12 \times R \times O \times (1-E)}{TDC}$

Rearranging this equation to solve for monthly rent:

$R_{\min} = \frac{TDC \times YOC_{\text{required}}} {12 \times O \times (1-E)}$

Where: $R_{\min}$ = Minimum monthly rent required for financial feasibility · $TDC$ = Estimated development cost per housing unit · $YOC_{\text{required}}$ = Minimum required developer yield on cost · $O$ = Stabilized occupancy rate · $E$ = Operating expense ratio

We calculate the break-even rent separately before and after the development fee reduction. Using the Pennsylvania example:

**Step 4a: Calculate break-even rent before fee reduction**

$R_{\min,\text{before}} = \frac{222,649 \times 0.07} {12 \times 0.95 \times (1-0.35)}$

$$R_{\min,\text{before}} \approx 2,103$$

Before the fee reduction, a newly constructed housing unit would need to generate approximately \$2,103 in monthly rent to meet the developer's required yield on cost.

**Step 4b: Calculate break-even rent after fee reduction**

$R_{\min,\text{after}} = \frac{197,649 \times 0.07} {12 \times 0.95 \times (1-0.35)}$

$$R_{\min,\text{after}} \approx 1,867$$

After the fee reduction, a newly constructed housing unit would need to generate approximately \$1,867 in monthly rent to meet the same required yield on cost.

| Calculation | Before fee reduction | After fee reduction |
|---|---:|---:|
| Development cost per unit | \$222,649 | \$197,649 |
| Required yield on cost | 7.0% | 7.0% |
| Minimum annual NOI required | \$15,585 | \$13,835 |
| Stabilized occupancy | 95% | 95% |
| Operating expense ratio | 35% | 35% |
| Break-even monthly rent | \$2,103 | \$1,867 |

The development fee reduction therefore decreases the minimum rent required for financial feasibility by approximately \$236 per month. This means that housing units capable of generating monthly rents between approximately \$1,867 and \$2,103 would not have passed the financial feasibility screen before the fee reduction but would pass it afterward. Importantly, this does not mean that rents for newly constructed housing units would necessarily decrease by \$236 per month. The calculation measures a reduction in the minimum rent required to support development, rather than a prediction of the rent developers would actually charge tenants.

#### Step 5: Estimate the proportion of financially feasible rents

We use ACS B25056 to estimate the distribution of monthly contract rents within each geography. Rather than evaluating financial feasibility using only the median rent, we evaluate it across the published distribution of rents. We selected this approach because rental housing markets contain units at a range of rental prices. A development cost reduction may make a portion of the rental market financially feasible even if the median rent remains below the required threshold. For example, consider a hypothetical county with the following distribution of monthly contract rents:

| Monthly contract rent | Number of rental households |
|---|---:|
| Less than \$1,000 | 2,500 |
| \$1,000–\$1,249 | 2,000 |
| \$1,250–\$1,499 | 1,500 |
| \$1,500–\$1,999 | 2,000 |
| \$2,000–\$2,499 | 1,000 |
| \$2,500–\$2,999 | 500 |
| \$3,000–\$3,499 | 300 |
| \$3,500 or more | 200 |
| Total cash-rent households | 10,000 |

This is a simplified illustrative distribution rather than actual Pennsylvania data. We exclude households reporting no cash rent from the denominator because these households do not provide an observed cash rental income against which to assess development feasibility.

**Step 5a: Estimate the feasible rent share before fee reduction**

Using the break-even rent of approximately \$2,103:

- All observed monthly rents of \$2,500 or more pass the financial feasibility screen.
- All observed monthly rents below \$2,000 fail the screen.
- A proportion of rents within the \$2,000–\$2,499 bracket pass the screen.

Because we do not observe individual rents within each published ACS bracket, we assume that rents are uniformly distributed within the bracket. For a partially eligible rent bracket, we calculate the proportion of rents meeting the threshold as:

$p_j = \frac{U_j-R_{\min}}{U_j-L_j}$

Where: $p_j$ = Proportion of rents within bracket $j$ passing the financial feasibility screen · $U_j$ = Upper boundary of rent bracket $j$ · $L_j$ = Lower boundary of rent bracket $j$ · $R_{\min}$ = Break-even monthly rent

For the \$2,000 to \$2,500 rent interval:

$p_j = \frac{2,500-2,103}{2,500-2,000} \approx 0.794$

We therefore estimate that 79.4% of observed rents within this bracket pass the financial feasibility screen. Because this bracket contains 1,000 rental households:

$1,000 \times 0.794 = 794$

| Rent category | Number passing the feasibility screen |
|---|---:|
| Below \$2,000 | 0 |
| \$2,000–\$2,499 | 794 |
| \$2,500 or more | 1,000 |
| Total feasible rent observations | 1,794 |

The estimated feasible rent share before the reform is:

$p_{\text{before}} = \frac{1,794}{10,000} = 17.94\%$

**Step 5b: Estimate the feasible rent share after fee reduction**

After the fee reduction, the minimum required rent decreases to approximately \$1,867. Using the same rent distribution, a larger proportion of rents within the \$1,500–\$1,999 bracket now meet the minimum financial feasibility threshold.

$p_j = \frac{2,000-1,867}{2,000-1,500} = 0.266$

We estimate that 26.6% of rents within the \$1,500–\$1,999 bracket now pass the financial feasibility screen.

$2,000 \times 0.266 = 532$

| Rent category | Before fee reduction | After fee reduction |
|---|---:|---:|
| Below \$1,500 | 0 | 0 |
| \$1,500–\$1,999 | 0 | 532 |
| \$2,000–\$2,499 | 794 | 1,000 |
| \$2,500 or more | 1,000 | 1,000 |
| Total feasible rent observations | 1,794 | 2,532 |
| Feasible rent share | 17.94% | 25.32% |

The estimated increase in the feasible rent share is:

$\Delta p = 25.32\%-17.94\% = 7.38\%$

The fee reduction increases the proportion of observed rents that could support financially feasible development by 7.38 percentage points in this hypothetical example. The general formula for calculating the feasible rent share is:

$p_{\text{feasible}} = \frac{\sum_{j=1}^{J} N_j \times p_j} {\sum_{j=1}^{J} N_j}$

Where: $N_j$ = Number of cash-rent households in rent bracket $j$ · $p_j$ = Proportion of rents in bracket $j$ meeting the break-even threshold · $J$ = Number of published cash-rent brackets

For rent brackets entirely above the break-even rent, $p_j = 1$. For rent brackets entirely below the break-even rent, $p_j = 0$. For rent brackets containing the break-even rent, we use linear interpolation to estimate $p_j$. For the highest published ACS rent bracket of \$3,500 or more, we assume an upper boundary of \$5,000. This allows us to interpolate within the highest bracket when the break-even rent exceeds \$3,500. The \$5,000 upper boundary is a model assumption rather than an observed maximum rent.

**Step 5c: Calculate the increase in financial feasibility**

We calculate the difference between the feasible rent shares before and after the development fee reduction.

$\Delta p = p_{\text{after}}-p_{\text{before}}$

Where: $p_{\text{before}}$ = Estimated proportion of observed cash rents that support development before the fee reduction · $p_{\text{after}}$ = Estimated proportion of observed cash rents that support development after the fee reduction · $\Delta p$ = Additional share of the rent distribution supporting financially feasible development

Using the actual Pennsylvania benchmark results:

| Metric | Before fee reduction | After fee reduction |
|---|---:|---:|
| Break-even monthly rent | \$2,103 | \$1,867 |
| Estimated feasible rent share | 6.6% | 10.5% |

The estimated feasible rent share increases by approximately 3.9 percentage points. These percentages describe the proportion of observed cash rents that meet the modeled financial threshold. They do not directly measure the proportion of actual development proposals that are financially feasible.

#### Step 6: Estimate the potential rental development opportunity pool

The preceding calculation tells us how much the financially feasible portion of the rental market expands as a result of reducing development fees. However, it does not tell us how many additional housing units would actually be constructed. To translate the change in financial feasibility into additional housing production, we first need to estimate the scale of potential development activity within each geography.

**Step 6a: Identify baseline gross housing additions**

We use the projected five-year gross housing additions from the baseline model (as explained in baseline section). Gross additions represent the number of newly constructed housing units before subtracting estimated housing losses. This is different from net housing additions, which account for demolitions, conversions and other housing losses. For example:

| Baseline calculation | Housing units |
|---|---:|
| Gross housing additions over five years | 10,000 |
| Estimated housing losses over five years | 2,000 |
| Net housing additions over five years | 8,000 |

We use the 10,000 gross additions rather than the 8,000 net additions because we are estimating opportunities associated with new construction activity. Housing losses reduce the overall housing stock but do not necessarily reduce the number of potential new development opportunities by the same amount. Using net additions could therefore understate development activity in areas experiencing both substantial construction and substantial housing losses.

**Step 6b: Estimate the rental share of housing development**

Our financial feasibility methodology evaluates rental housing development because it uses rental income and yield on cost. However, baseline gross housing additions include both rental and owner-occupied housing units. We therefore use the proportion of existing occupied housing units that are renter-occupied as a proxy for the share of potential construction activity associated with rental housing. For example, consider a county with the following housing tenure distribution:

| Housing tenure | Occupied housing units |
|---|---:|
| Owner-occupied housing units | 60,000 |
| Renter-occupied housing units | 40,000 |
| Total occupied housing units | 100,000 |

The renter share is calculated as:

$s_{\text{rental}} = \frac{40,000}{100,000} = 40\%$

If the county has projected gross housing additions of 10,000 units over five years, we estimate that 40% of this activity could represent rental housing development opportunities.

$10,000 \times 0.40 = 4,000$

We recognize that the tenure distribution of existing housing stock may differ from the tenure distribution of newly constructed housing. However, we use this measure as a geographically consistent proxy because data on future rental development activity are not available in the model.

**Step 6c: Calculate the rental development opportunity pool**

We introduce an opportunity multiplier to allow users to adjust the estimated scale of potential development opportunities.

| Input | Default value | Source |
|---|---:|---|
| Five-year gross housing additions | Varies by geography | Baseline model |
| Renter share of occupied housing | Varies by geography | ACS tenure data |
| Opportunity pool multiplier | 1.0 | Model assumption |

The general formula is:

$Q = G_{\text{baseline}} \times s_{\text{rental}} \times M_{\text{opportunity}}$

Where: $Q$ = Estimated rental development opportunity pool · $G_{\text{baseline}}$ = Projected five-year gross housing additions from the baseline model · $s_{\text{rental}}$ = Proportion of occupied housing units that are renter-occupied · $M_{\text{opportunity}}$ = Adjustable opportunity pool multiplier

Using the example above:

$Q = 10,000 \times 0.40 \times 1.0 = 4,000$

We therefore estimate an opportunity pool equivalent to 4,000 potential rental housing units over five years. The opportunity multiplier allows users to test whether the potential development opportunity pool could be larger or smaller than suggested by baseline construction activity.

| Opportunity multiplier | Estimated opportunity pool |
|---|---:|
| 0.5 | 2,000 |
| 1.0 | 4,000 |
| 1.5 | 6,000 |
| 2.0 | 8,000 |

The opportunity pool should not be interpreted as an observed inventory of proposed housing units, stalled developments or available construction sites. Instead, it is a proxy for the scale of potential rental housing development activity within the geography.

#### Step 7: Translate the increase in financial feasibility into additional housing production

Once we have estimated the potential development opportunity pool, we apply the change in the feasible rent share to estimate the number of additional housing units that could be constructed.

$\Delta H_{\text{fee}} = Q \times (p_{\text{after}}-p_{\text{before}})$

Where: $\Delta H_{\text{fee}}$ = Additional housing units resulting from the development fee reduction · $Q$ = Estimated rental development opportunity pool · $p_{\text{after}}$ = Feasible rent share after the fee reduction · $p_{\text{before}}$ = Feasible rent share before the fee reduction

For example, assume a county has the following characteristics:

| Metric | Value |
|---|---:|
| Five-year gross housing additions | 10,000 |
| Renter share of occupied homes | 40% |
| Opportunity multiplier | 1.0 |
| Estimated rental development opportunity pool | 4,000 |
| Feasible rent share before fee reduction | 20% |
| Feasible rent share after fee reduction | 30% |
| Increase in feasible rent share | 10 percentage points |

The estimated additional housing production is:

$\Delta H_{\text{fee}} = 4,000 \times (0.30-0.20)$

$$\Delta H_{\text{fee}} = 400$$

Under these assumptions, reducing development fees would result in an estimated 400 additional housing units over five years.

**Rationale for using the difference in feasible shares**

The difference-based methodology avoids the instability of dividing by a small or zero initial feasible share. For an opportunity pool of 4,000 units:

| Feasible share before | Feasible share after | Increase in feasible share | Additional units |
|---|---:|---:|---:|
| 20% | 30% | 10 percentage points | 400 |
| 5% | 15% | 10 percentage points | 400 |
| 1% | 11% | 10 percentage points | 400 |
| 0% | 10% | 10 percentage points | 400 |

Unlike the original ratio-based approach, the calculation continues to operate when the initial feasible share is zero. Because the difference between two feasible shares cannot exceed 100 percentage points, the estimated additional housing production cannot exceed the specified opportunity pool. This provides a mathematical bound on estimated housing production, given the selected opportunity pool. However, this bound does not independently establish that the opportunity pool reflects actual development capacity. Our methodology assumes that each newly feasible unit-equivalent opportunity translates into one additional completed housing unit within the five-year projection period. Unlike the ADU and TOD scenarios, we do not apply a separate behavioral uptake or development completion factor after estimating the number of newly feasible opportunities. This is an important modeling assumption. Financial feasibility is a necessary condition for many developments to proceed, but it does not guarantee that a development will be initiated or completed.

The relationship between the feasible rent share and actual housing production has not been empirically calibrated using observed development activity following fee reductions.

#### Step 8: Calculate the development fee reduction scenario results

Using the Pennsylvania benchmark, the model produces the following results:

| Calculation stage | Benchmark result |
|---|---:|
| BPS construction valuation proxy per unit | \$139,252 |
| Development fee before reform | \$50,000 |
| Development fee after reform | \$25,000 |
| Development cost before reform | \$222,649 |
| Development cost after reform | \$197,649 |
| Required yield on cost | 7.0% |
| Break-even monthly rent before reform | \$2,103 |
| Break-even monthly rent after reform | \$1,867 |
| Reduction in break-even monthly rent | Approximately \$236 |
| Feasible rent share before reform | 6.6% |
| Feasible rent share after reform | 10.5% |
| Increase in feasible rent share | Approximately 3.9 percentage points |
| Estimated rental development opportunity pool | 27,070 |
| Estimated additional housing units | 1,059 |

Using the displayed rounded values:

$\Delta H_{\text{fee}} = 27,070 \times (0.105-0.066)$

$$\Delta H_{\text{fee}} \approx 1,056$$

The model calculates 1,059 additional housing units using the underlying unrounded values. We calculate the development fee reduction scenario for the state as a whole. Across Pennsylvania, our benchmark methodology estimates 1,059 additional housing units resulting from the development fee reduction.

#### Step 9: Calculate total housing production under the fee reduction scenario

We add the estimated additional housing units resulting from the fee reduction to the baseline net housing production.

$\Delta H_{\text{scenario}} = \Delta H_{\text{baseline}} + \Delta H_{\text{fee}}$

Where: $\Delta H_{\text{scenario}}$ = Total net housing production under the development fee reduction scenario · $\Delta H_{\text{baseline}}$ = Projected net housing production without the policy intervention · $\Delta H_{\text{fee}}$ = Additional housing production resulting from the development fee reduction

The Pennsylvania benchmark results are summarized below:

| Calculation stage | Estimated housing units |
|---|---:|
| Baseline net housing production over five years | 13,346 |
| Additional housing units resulting from fee reduction | 1,059 |
| Total net housing production under fee reduction scenario (a few new homes are also lost within the five years) | 14,399 |

The estimated percentage increase in housing production relative to the baseline is:

$\frac{1,053}{13,346} \times 100 \approx 7.9\%$

Under our benchmark assumptions, reducing development fees by \$25,000 per housing unit increases projected five-year net housing production in Pennsylvania by approximately 7.9% relative to the baseline. This represents an increase in the modeled number of net additional housing units over five years, rather than a 7.9% increase in the overall existing housing stock. The estimated production increase is conditional on our construction cost, rental income, developer return and development opportunity assumptions. **Why a difference and not a ratio?** Where almost no rents are high enough today, dividing by that small share turns a small change into a huge one. On Pennsylvania data the ratio gave about 63,000 extra homes, far more than the whole baseline. The difference gives about 1,100. We apply it only to the rented share of new homes, because the test is about rents. **Construction spending** = homes built × hard costs per home. The **spending index** sets the baseline in 2024 to 100. It moves with population growth and with the policy.

**County rankings** run the same steps on each county and sort the results, by number of homes or per 1,000 homes today. "Added by policy" is the five-year total before losses. Counties are worked out one at a time, so they may not add up exactly to the state result. Counties with missing data are left out, and ties share a rank. **The national map** runs the same steps on each state and DC, with each state's own population growth, regional loss rate, permit values, rents and incomes. The baseline shows net new homes. A policy shows the homes it adds before losses. Numbers typed in step 5 apply to every state. For transit, it adds up each state's counties and counts rail stops only, because there are too many bus stops to load for the whole country.

# Limitations and Known Edge Cases

- **The policy scenarios are not validated.** Only the baseline is checked against real results (2014–2018 prediction against the 2019–2023 count).
- **The ADU scenario may be too high.** The 45% income limit counts only the ADU loan. Lenders also count the owner's current mortgage and other debts. Expected rent from the ADU, which would help an owner qualify, is not counted either. We also don't check whether owners have the cash share, which is about $60,000 in Pennsylvania.
- **The ADU scenario uses average mortgages.** Owners with no mortgage can borrow much more than owners with one, but we give every owner in a place the same average.
- **The ADU cost is really the cost of a house.** A new house is usually much bigger than an ADU, so our cost is probably too high and our ADU count too low. Turning a garage or basement into an ADU, or using a prefabricated one, can cost even less. Permit values are from 2021–2025 and are not adjusted for price changes.
- **Some lots may already have an ADU or already allow one.** We can't see this in the ACS, so some of the homes may not be new because of the policy.
- **ADU grants assume there is enough money for every owner who qualifies.** We don't check a program's budget.
- **The fee scenario counts rental homes only.** It leaves out any homes for sale that a fee cut would add. It also compares new projects with rents people already pay, and new apartments usually rent for more. Both could make it too low.
- **The fee scenario uses rents everywhere, even where most homes are owned.** In many counties most households own, and many pay a mortgage instead of rent. Our test only looks at rents, so we assume the homes a fee cut adds would be rentals. It says nothing about homes built to sell, and it rests on fewer rents in places with few renters.
- **The fee scenario assumes every project that now pays off gets built within five years.** Land, zoning, loans, workers and local approval can all stop one, which would make the result too high.
- **New homes may not be rented at the same rate as homes today.** We use today's rental share. If more of the new homes are rentals, the fee cut adds more.
- **The fee cut adds nothing where the baseline has no new homes.** It could still help in places where high costs have stopped building altogether.
- **Not every place charges $50,000 in fees.** The amount comes from the challenge brief, not a survey of local fees. Some fees may also already be in the permit value. We don't count the money a government would give up.
- **Savings may not reach renters.** Developers could keep them, or land prices could rise.
- **The baseline depends entirely on population growth.** A place that is losing people gets no new homes, even though places like that usually still build some. This makes the baseline too low there. It also leaves out homes built to replace lost ones, or because households are getting smaller. The ACS growth rate also reflects the 2020 Census, which reset the counts. Yearly Census estimates show Pennsylvania growing only [0.4% in total from 2020 to 2025](https://www.census.gov/quickfacts/PA), so try a lower rate.
- **Vacation areas have many homes per person,** because second homes count as homes. New homes there may be too high.
- **Loss rates are regional and from 2015–2017.** Every place in a region gets the same rate. They cannot show a local demolition program, a disaster or the age of local homes.
- **Construction cost is a state average.** It misses differences between cities and rural areas in the same state.
- **Permit value may be lower than the true cost to build.** It is an estimate made when the permit is issued.
- **Transit density counts single-family lots only.** The challenge asks for more residential density near major stops. We apply it to single-family lots, where today's zoning limits homes the most. Apartment buildings, parking lots, vacant land and commercial sites near stations are left out, so this is likely a low estimate. "Two extra homes per lot" stands for the added height or floor area the policy allows.
- **Bus stops get the same half-mile buffer as rail** if you include them, which is generous.
- **The lot check is a first screen, not a permit decision.** It does not check overlays, historic status, setbacks or owner occupancy. Under today's rules, the city also requires the ADU to fit inside an existing building.
- **Averages can hide differences.** The tool runs the fee scenario once on the whole state. Running it on each county and adding them up gives a different total.
- **All major stops count the same,** however often trains run.
- **City results borrow the county's transit coverage** in the main result. The city examples use each city's own stops and land, so they can differ.
- **Small places and tracts have wide survey error.** The tool does not show those margins, so small gaps between ranked counties mean little.
- **Connecticut uses planning regions instead of counties.** The state's 8 counties were replaced by 9 planning regions in the 2022 ACS. The 2014–2018 ACS has no numbers for them, so each region uses the whole state's population growth, and the accuracy check can't run for Connecticut.
- **Scenarios can't be added together.** The same lot could be counted twice.

# Sensitivity Notes

**What moves the result most?** is a live table in the tool. It moves population growth, homes lost and each assumption 25% down and up, one at a time, and puts the largest effect first. What always holds:

| Change | Effect |
| --- | --- |
| Faster population growth | More new homes, in direct proportion where population is growing |
| Double the share of able owners who build | ADU homes double |
| Double the lots redeveloped, or the extra homes per lot | Transit homes double |
| Lower ADU cost, a larger cash share, a lower rate or a longer loan | ADU homes rise, more where incomes and values are modest |
| Widen the distance from stops | Transit homes rise, but less where stops are already close together |
| Count bus stops too | Transit homes rise, most in places with no rail |

Ranges on the cards: ADU and transit halve and double the share built or redeveloped. The fee reduction moves the cap rate by 0.5 points. The baseline has no range, so use the accuracy check to judge it. **Pennsylvania, homes added by each policy over five years.** The largest three policy assumptions for each:

| Scenario | Number changed | 25% lower | Starting value | 25% higher |
| --- | --- | --- | --- | --- |
| ADUs | Cost to build one ADU | 7,925 | 4,374 | 2,446 |
| ADUs | Able owners who build | 3,280 | 4,374 | 5,467 |
| ADUs | Detached lots that fit an ADU | 3,333 | 4,374 | 5,415 |
| Transit | Distance from a stop | 6,861 | 9,745 | 11,967 |
| Transit | Extra homes per lot | 7,309 | 9,745 | 12,182 |
| Transit | Lots redeveloped | 7,309 | 9,745 | 12,182 |
| Fees | Homes occupied (higher stops at 100%) | 264 | 1,053 | 1,385 |
| Fees | Hard costs per home | 1,577 | 1,053 | 533 |
| Fees | Fee reduction | 689 | 1,053 | 1,418 |

These come from the tool's own code and saved 2019–2023 ACS data, a saved copy of the rail stops, and Pennsylvania's population in both ACS periods. The baseline in this run is 13,346 net new homes: 88,263 built minus 74,917 lost. If population grows 25% slower, the state loses about 8,700 homes instead. If it grows 25% faster, it gains about 35,500. See [Policy Scenario Comparison](POLICY_SCENARIO_COMPARISON.md) for what could change the ranking.

# How We Test It

`bash scripts/test.sh` runs the tool's real code against answers worked out separately. It covers the population and loss formulas, each policy scenario, the cost table, the saved data files and the links in these documents. GitHub runs it on every push. It does not call the live data services.

# Intended Users and Appropriate Use Cases

**Use it to:**

- compare the rough size of different policies in one place
- see which assumptions matter most before paying for a detailed study
- start a conversation with numbers people can question and change

**Do not use it to:**

- set a budget, a housing target or a fee level on its own
- decide about a single property or project
- rank small towns or tracts against each other
- claim that a policy will produce an exact number of homes
