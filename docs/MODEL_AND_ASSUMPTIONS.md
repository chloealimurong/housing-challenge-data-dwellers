# Model & Assumptions Overview

**Data Dwellers • any US state, with Pennsylvania as the benchmark • December 2026**

## Purpose and scope

How many more homes might a state gain over five years if one housing rule changes? The tool compares legalizing accessory dwelling units (ADUs), raising density near major transit stations and halving development fees. Each reform runs independently against current rules. The results help state and local staff decide which assumptions and places warrant closer investigation.

We measure **net change in the number of housing units**. Permits record permission to build. A stock change accounts for additions and losses, giving policymakers a measure closer to the homes available for occupancy. The model cannot establish that those homes will be built, occupied or affordable.

Our starting stock is the [2019–23 American Community Survey (ACS)](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/). It describes a [five-year period](https://www.census.gov/help/topics/faq.what-do-the-acs-5-year-estimates-represent.html). The projection is a hypothetical five-year continuation under specified conditions. It does not claim a current 2026 housing count or a calendar-year forecast.

### Other states

The same model runs for any state with a user's Census key. The inputs and formulas match Pennsylvania's. Three things differ. Census inputs are requested live, so results can change when Census revises a release. A county without a rail record counts as zero stations instead of unknown. A county with suppressed Census inputs drops out of that reform's total, and the result reports how many counties it covers. The baseline always includes every county. Population estimates come from a saved national file of [Census county estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv), because the 2025 estimates are not offered through the keyed Census API. See the [README](../README.md#any-state-with-your-own-census-key) for sources and edge cases.

## How to read a result

Pennsylvania starts with <!--pa:units-->5,779,663<!--/pa--> homes in the ACS. The baseline projects about <!--pa:gross-->105,634<!--/pa--> additions and <!--pa:loss-->74,849<!--/pa--> losses over five years. Subtracting before rounding gives **<!--pa:baseline.net-->+30,786<!--/pa--> net new homes**. A policy's additional homes are the difference from that same baseline.

| Independent run | Net change | Change above baseline | Tested range above baseline |
| --- | --- | --- | --- |
| Current rules | <!--pa:baseline.net-->+30,786<!--/pa--> | Reference | Baseline net range <!--pa:baseline.low-->-6,639<!--/pa--> to <!--pa:baseline.high-->68,210<!--/pa--> |
| One ADU allowed | <!--pa:adu.net-->+32,576<!--/pa--> | <!--pa:adu.delta-->+1,790<!--/pa--> | <!--pa:adu.deltaLow-->378<!--/pa-->–<!--pa:adu.deltaHigh-->9,588<!--/pa--> |
| Transit density | <!--pa:tod.net-->+41,378<!--/pa--> | <!--pa:tod.delta-->+10,593<!--/pa--> | <!--pa:tod.deltaLow-->4,300<!--/pa-->–<!--pa:tod.deltaHigh-->21,185<!--/pa--> |
| Halve fees | <!--pa:fees.net-->+33,318<!--/pa--> | <!--pa:fees.delta-->+2,532<!--/pa--> | <!--pa:fees.deltaLow-->973<!--/pa-->–<!--pa:fees.deltaHigh-->4,088<!--/pa--> |

The transit increment covers <!--pa:transitCounties-->54<!--/pa--> counties with transit records. All 67 contribute to the baseline. We display model sensitivity to assumptions separately from survey uncertainty. The intervals are scenarios, with no statistical probability attached. Adding policy rows could count the same homes twice.

## Core assumptions and their rationale

The [benchmark specification](CHALLENGE_SPEC.md) sets the policy definitions, horizon and fee amount. Every other number below cites the published figure we checked it against. Where we found no published figure, the row says "Judgment" and has no link, and its test range shows how much the result depends on it.

The tables below use the values, tested settings and explanations in [assumptions.json](../assumptions.json). A single setting indicates a fixed benchmark. We use ACS dollar estimates as published and pool permit valuations in nominal dollars. A change in the construction or land market can invalidate the assumptions.

### Current rules

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Homes lost, times the AHS rate](https://www.huduser.gov/portal/datasets/cinch/cinch15/National-Report.pdf) | 1× | 0.5× to 1.5× | 1 uses the American Housing Survey's regional net loss rate, adjusted for each county's mix of home ages and types. Test half and one and a half times, because the AHS covers one two-year period. |

Losses come from the American Housing Survey (AHS), [Components of Inventory Change 2015–2017](https://www.huduser.gov/portal/datasets/cinch/cinch15/National-Report.pdf), published by HUD. HUD has withdrawn the 2017–2019 report because of a coding error, so 2015–2017 is the latest period with these tables. Growth uses [Census population estimates, Vintage 2025](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv).

### Accessory dwelling units

We model permitting one detached or semi-detached ADU of at least 600 square feet per existing single-family lot without additional parking. We focus on owner-occupied homes because our available income and equity variables describe homeowners. We screen physical and financial capacity before applying an incremental uptake rate so that legal eligibility is not equated with construction.

**Data sources, reference periods and assumptions**
American Community Survey, 2019–2023. B25032 identifies owner-occupied single-family units; B25076–B25078 provide home value quartiles; B25081 provides mortgage prevalence; B25118 supplies owner income brackets. These are aggregate distributions, not matched records of individual homeowners.

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [ADU construction cost](https://ternercenter.berkeley.edu/blog/cci-adu-survey) | $600/sq ft | $300/sq ft to $750/sq ft | California's statewide median was $250 per square foot in a 2021 survey of ADU owners (Terner Center). $600 is a high, cautious cost. A lower cost means more ADUs. Test $300 to $750. |
| [ADU size](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/main/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | 600 sq ft | 600 sq ft to 900 sq ft | The challenge sets a minimum of 600 square feet for one detached or attached ADU per single-family lot with no added parking. Test up to 50% more floor space. |
| [Grant per ADU](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/main/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | $0 | $0 to $25,000 | The benchmark ADU scenario has no grant. Step 4's $25,000 grant option lowers borrowing dollar for dollar. |
| Share financed | 90% | 75% to 100% | Owners borrow 90% of the cost and pay 10% in cash. We found no published average. Test 75% to 100%. |
| [Annual borrowing rate](https://experian.com/blogs/ask-experian/heloc-rates) | 7.5% | 5.5% to 9.5% | The average home equity line rate was 7.78% in December 2026 (Experian, from Curinos data). Test two points either way. |
| Loan term | 20 years | 10 years to 30 years | Level monthly payments over 20 years. We found no published average repayment period for home equity loans. Test 10 and 30 years. |
| [Income available for payment](https://selling-guide.fanniemae.com/sel/b3-6-02/debt-income-ratios) | 45% | 25% to 45% | Fannie Mae allows up to 45% of income for all debts on manually reviewed loans with strong credit and reserves (36% otherwise). This payment alone may use it, so the result is generous. Test 25% to leave room for other debts. |
| Combined borrowing limit | 85% | 75% to 95% | All loans together may reach 85% of home value. We found no published standard. Test ten points either way. |
| [Mortgage balance vs. value](https://fred.stlouisfed.org/data/HOEREPHRE) | 50% | 30% to 70% | Owners with a mortgage owe half their home's value. Across all owners this is about 30% owed, close to the 29% implied by owners' equity of about 71% in 2023 (Federal Reserve, via FRED). |
| Detached lots with space | 50% | 25% to 75% | Half of detached lots have room for an ADU. Lot geometry is not in the data. Test a quarter to three quarters. |
| Attached lots with space | 10% | 5% to 20% | One in ten attached lots has room. Test half and double. |
| [Additional ADU uptake](https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply) | 2% | 1% to 4% | Extra builds over five years among screened owners. To compare: cities with permissive ADU rules issued 81 permits per 100,000 residents in 2025, or 26 outside California (Pew, 2026). Test half and double. |

### Baseline Model Methodology

We estimate baseline housing growth over the next five years in four steps. Recent construction gives the number of homes built for each resident a county added. Census population estimates give the residents a county is expected to add. Their product is new construction. We subtract homes lost, using the AHS loss rate for the county's Census region.

#### Step 1: Estimate annual housing construction

We use ACS B25034, which provides the number of existing housing units by the year they were built. The 2019–2023 ACS estimates that Pennsylvania has <!--pa:built2020-->33,803<!--/pa--> housing units built in 2020 or later.

However, the ACS collects survey responses continuously over five years, rather than counting all housing units at the end of 2023. Respondents surveyed earlier in the period would have observed fewer newly constructed homes than those surveyed later. A household surveyed in mid-2020 would only observe homes constructed during the first six months of 2020, while a household surveyed in mid-2023 could observe homes constructed over the previous three and a half years.

Assuming construction occurs at a constant pace and survey years are weighted equally:

| Survey year | Years of construction since January 2020 that could be observed |
|---|---:|
| 2019 | 0 |
| 2020 | 0.5 |
| 2021 | 1.5 |
| 2022 | 2.5 |
| 2023 | 3.5 |
| **Average** | **1.6** |

On average, the pooled ACS estimate represents about 1.6 years of construction. We divide each county's recent construction by 1.6 to estimate a yearly pace. For Pennsylvania the counties sum to <!--pa:builtPerYear-->21,127<!--/pa--> homes a year.

#### Step 2: Turn construction into homes per added resident

For each county, we divide the yearly pace by the residents it added each year between the July 2020 and July 2023 Census population estimates. This is the number of homes built for each added resident.

$$
\text{Homes per added resident} = \frac{\text{Built 2020 or later} \div 1.6}{(\text{Population}_{2023} - \text{Population}_{2020}) \div 3}
$$

Both measures cover roughly the same years. Built-2020-or-later homes span January 2020 to the 2023 survey year, and the population change spans July 2020 to July 2023.

#### Step 3: Project gross housing additions over five years

We project the residents each county will add over the next five years. We take the county's average yearly growth rate between the July 2020 and July 2025 estimates and compound it for five years from the 2025 population.

$$
g = \left(\frac{\text{Population}_{2025}}{\text{Population}_{2020}}\right)^{1/5} - 1
$$

$$
\text{Residents added} = \text{Population}_{2025} \times \left((1+g)^5 - 1\right)
$$

$$
\text{Five-year gross additions} = \text{Homes per added resident} \times \text{Residents added}
$$

When a county's projected growth matches its recent growth, this gives nearly the same answer as five years of the recent building pace. It differs where growth has sped up or slowed since 2023.

A county that lost residents in either period has no meaningful homes-per-resident ratio, and it can still build homes. Those counties keep the recent building pace: five times the yearly pace from Step 1. In Pennsylvania, <!--pa:populationCounties-->0<!--/pa--> of <!--pa:counties-->67<!--/pa--> counties use population growth and <!--pa:paceCounties-->67<!--/pa--> keep the building pace. The tool shows which method each county uses under "Inside the model" and in the CSV report.

Statewide, five-year gross additions are <!--pa:gross-->105,634<!--/pa-->.

#### Step 4: Estimate housing losses

Not all existing housing units remain in the housing stock. Housing units may be lost through demolition, natural disasters, deterioration, conversion to non-residential uses or the removal of manufactured homes.

We measure losses with the AHS and apply them to the ACS stock. Both surveys draw their homes from the Census Bureau's Master Address File, but they answer different questions:

- **The AHS follows the same homes over time.** It can see a specific home disappear between one survey and the next. That makes it the national source for homes lost. It publishes these counts only for the nation and its four Census regions.
- **The ACS draws a new sample of homes every year.** It cannot follow one home, so it cannot count losses. It does report the stock, and the age and type of homes, for every county and tract.

So we take the regional loss rate from the AHS and apply it to the ACS stock, which goes down to census tracts.

**Regional net loss rate.** For each region, we take homes permanently lost between the 2015 and 2017 surveys (demolished, destroyed, moved or merged) and subtract homes that joined the stock in other ways (a mobile home moved in, a house split in two). A home that moves or is split is counted once on each side, so counting losses alone would overstate them. We divide by the 2015 stock and by the two years between surveys.

| Region | Stock in 2015 | Permanently lost | Added in other ways | Net loss per year |
| --- | ---: | ---: | ---: | ---: |
| Northeast | 23,783,100 | 207,600 | 84,400 | 0.259% |
| Midwest | 29,552,500 | 201,200 | 90,200 | 0.188% |
| South | 51,890,500 | 447,000 | 256,800 | 0.183% |
| West | 29,563,900 | 135,200 | 71,600 | 0.108% |

Losses come from forward-looking Table A, homes added in other ways from backward-looking Table A. These are the same figures Chloe's version of the tool uses.

**Local adjustment.** Older homes, apartments and mobile homes are lost more often. The AHS reports permanent loss rates by year built and by type of building. We weight those rates by each county's mix of homes in ACS B25034 (year built) and B25024 (units in structure), and compare the result with the same calculation for the county's whole region. A county scoring 1.1 is 10% more likely than its region to lose a home. We multiply the regional rate by this ratio. Age and type are treated as independent.

| Built | Permanently lost per year | | Type | Permanently lost per year |
| --- | ---: | --- | --- | ---: |
| 2010 or later | 0.27% | | Detached house | 0.24% |
| 2000s | 0.28% | | Attached house | 0.33% |
| 1990s | 0.23% | | Apartment, 2 or more homes | 0.47% |
| 1980s | 0.27% | | Mobile home and other | 1.28% |
| 1970s | 0.34% | | | |
| 1960s | 0.40% | | | |
| 1950s | 0.23% | | | |
| 1940s | 0.57% | | | |
| Before 1940 | 0.73% | | | |

HUD's year-built rows repeat two labels. Read in order, they are the 1940s and the 1930s, and we pool 1939 and earlier as "Before 1940". Homes built 2020 or later join the 2010-or-later row.

$$
\text{Five-year losses} = 5 \times \text{Stock} \times \text{Regional net rate} \times \frac{\text{County risk score}}{\text{Region risk score}}
$$

Pennsylvania is in the Northeast, with a regional net rate of <!--pa:regionRate-->0.259%<!--/pa--> a year. After the local adjustment, Pennsylvania's counties lose <!--pa:lossPerYear-->14,970<!--/pa--> homes a year, or <!--pa:lossRate-->0.259%<!--/pa--> of the stock, and <!--pa:loss-->74,849<!--/pa--> over five years. We apply the rate to the starting stock each year rather than to a shrinking stock.

#### Step 5: Calculate net baseline housing growth

| Calculation | Estimated housing units |
|---|---:|
| Starting housing stock | <!--pa:units-->5,779,663<!--/pa--> |
| Yearly construction pace | <!--pa:builtPerYear-->21,127<!--/pa--> |
| Five-year gross additions | <!--pa:gross-->105,634<!--/pa--> |
| Five-year housing losses | <!--pa:loss-->74,849<!--/pa--> |
| **Five-year net housing additions** | **<!--pa:baseline.net-->+30,786<!--/pa-->** |
| **Percentage growth in housing stock** | **<!--pa:growth-->0.53%<!--/pa-->** |

Calculations use unrounded values before rounding the final results. We apply this method to each county before adding up to the state. The model allows negative growth. If a county loses more homes than it builds, its projected stock declines. Census tracts and county subdivisions use their own construction and stock with their county's growth ratio and loss adjustment.

#### Rationale and limitations

We selected this method because the ACS provides standardized housing stock and year-built estimates across urban and rural places, the AHS measures losses by following the same homes, and Census population estimates are the official yearly county series.

- **Recent construction is estimated rather than directly observed.** ACS B25034 counts existing homes by year built. Homes built and then removed are missed.
- **The 1.6-year adjustment is an approximation.** It assumes a constant pace, equally weighted survey years and responses at mid-year.
- **Population estimates are estimates.** Census revises them each year. A county with very small population growth can show a large number of homes per added resident, because the denominator is small.
- **Homes per added resident are held fixed.** We do not model how interest rates, costs or rules change the link between residents and construction.
- **Loss rates are regional and from 2015–2017.** They cannot show a local demolition program, a disaster or change since 2017. The 2017–2019 tables were withdrawn by HUD. The test range of half to one and a half times the rate covers part of this.
- **The local adjustment treats age and type as independent.** Places with many mobile homes may show too much loss, because part of that loss is homes being moved.
- **ACS estimates are subject to sampling error,** especially for recent construction in small places.
- **The starting stock is a five-year period estimate,** not a count at a precise date.

The baseline is a consistent reference point for comparing policies, not a forecast.

**Calculations for ADU Build**
### ADU Scenario Calculations

Our methodology estimates the number of additional ADUs that could be 
constructed over five years by screening existing single-family homes 
against three eligibility criteria: physical suitability, available home 
equity, and household income. We then apply an incremental uptake rate 
to estimate how many eligible homeowners would actually construct an ADU.

#### Step 1: Estimate the number of physically suitable homes

We use ACS B25032 to identify the number of owner-occupied single-family 
detached and attached housing units in each geography.

Because we do not have parcel-level data on lot sizes, existing building 
footprints or setbacks, we use the following assumptions to estimate 
the proportion of homes that could physically accommodate an ADU:

| Housing type | Assumed share physically suitable | Source |
|---|---:|---|
| Owner-occupied single-family detached | 50% | Model assumption |
| Owner-occupied single-family attached | 10% | Model assumption |

We assume detached homes are more likely to have sufficient space for 
an ADU than attached homes.

The general formula is:

$$
N_{\text{physical}} = (N_d \times s_d) + (N_a \times s_a)
$$

Where:

- $N_d$ = Number of owner-occupied single-family detached homes
- $N_a$ = Number of owner-occupied single-family attached homes
- $s_d$ = Proportion of detached homes physically suitable for an ADU
- $s_a$ = Proportion of attached homes physically suitable for an ADU

Applying this methodology across Pennsylvania:

| Metric | Housing units |
|---|---:|
| Total owner-occupied single-family homes | 3,398,538 |
| Estimated physically suitable homes | 1,424,717 |
| Proportion passing the physical suitability screen | 41.9% |

This represents our initial pool of potential ADU opportunities, before 
accounting for homeowners' financial capacity or willingness to build.

We do not claim that these homes have been individually assessed for 
physical or legal development feasibility.

#### Step 2: Calculate ADU construction cost and financing requirement

We estimate the total cost of constructing an ADU using an assumed 
unit size and construction cost per square foot.

| Input | Default value | Source |
|---|---:|---|
| ADU floor area | 600 sq. ft. | Challenge specification |
| Construction cost per square foot | \$600 | Model assumption |
| Share of construction cost financed | 90% | Model assumption |
| Construction subsidy | \$0 | Adjustable policy input |

The total construction cost is calculated as:

$$
C_{\text{ADU}} = A \times c
$$

Where:

- $A$ = ADU floor area in square feet
- $c$ = Construction cost per square foot

Using our benchmark assumptions:

$$
C_{\text{ADU}} = 600 \times 600 = 360,000
$$

We then calculate the amount the homeowner would need to borrow, 
accounting for any available construction subsidy.

$$
P = \max(0, f \times C_{\text{ADU}} - S)
$$

Where:

- $P$ = Required loan principal
- $f$ = Proportion of construction cost financed
- $S$ = Available construction subsidy

| Calculation | Benchmark scenario | Illustrative grant scenario |
|---|---:|---:|
| ADU construction cost | \$360,000 | \$360,000 |
| Share of construction cost financed | 90% | 90% |
| Financing requirement before subsidy | \$324,000 | \$324,000 |
| Construction subsidy | \$0 | \$25,000 |
| Required loan principal | \$324,000 | \$299,000 |
| Assumed homeowner cash contribution | \$36,000 | \$36,000 |

The maximum function prevents the required loan principal from becoming 
negative if the subsidy exceeds the financing requirement.

We use \$600 per square foot as a cautious, high cost. It is not an 
observed local ADU cost: California's statewide median was \$250 per 
square foot in a 2021 survey of ADU owners 
([Terner Center](https://ternercenter.berkeley.edu/blog/cci-adu-survey)). The original workbook used a 400-square-foot 
example; we increased this to 600 square feet to align with the 
challenge specification.

Both construction cost and ADU size are adjustable, allowing users to 
test alternative construction methods and local market conditions.

#### Step 3: Estimate home equity and available borrowing capacity

We use ACS B25081 to determine the proportion of homeowners with and 
without existing mortgages in each geography. However, the ACS does 
not provide information on outstanding mortgage balances or the amount 
of home equity available to individual homeowners.

To estimate available borrowing capacity, we use the following inputs:

| Input | Default value | Source |
|---|---:|---|
| Maximum combined loan-to-value (CLTV) ratio | 85% | Model assumption |
| Outstanding mortgage balance as a percentage of home value, among homeowners with mortgages | 50% | Model assumption |
| Percentage of homeowners with existing mortgages | Varies by geography | ACS B25081 |
| Mortgage prevalence fallback if data are missing | 60% | Model assumption |

The combined loan-to-value ratio represents the maximum proportion 
of a property's value that a homeowner can borrow against, including 
both existing and additional mortgage debt.

Under our assumptions:

- Homeowners without mortgages can borrow up to 85% of their 
  property value.
- Homeowners with mortgages can borrow an additional 35% of their 
  property value (85% - 50%).

**Step 3a: Calculate the weighted average available borrowing capacity**

We calculate a weighted average borrowing capacity based on the 
proportion of homeowners with and without mortgages in each geography.

For example, in a county where 60% of homeowners have existing mortgages:

| Homeowner category | Share of homeowners | Available borrowing capacity |
|---|---:|---:|
| Without a mortgage | 40% | 85% |
| With a mortgage | 60% | 35% |

The general formula is:

$$
B = (1-m) \times L + m \times (L-b)
$$

This can be simplified to:

$$
B = L - (m \times b)
$$

Where:

- $B$ = Weighted average available borrowing capacity
- $m$ = Proportion of homeowners with existing mortgages
- $L$ = Maximum combined loan-to-value ratio
- $b$ = Assumed outstanding mortgage balance as a proportion of 
  home value among homeowners with mortgages

Using the example above:

$$
B = (0.40 \times 0.85) + (0.60 \times 0.35) = 0.55
$$

We therefore assume that homeowners in this county can, on average, 
borrow an additional 55% of their property value.

Where mortgage prevalence data are missing, the model may substitute 
a default mortgage prevalence of 60%. However, the Pennsylvania county 
benchmark dataset contains complete mortgage prevalence observations 
and does not require this substitution.

**Step 3b: Calculate the minimum property value required to finance an ADU**

We divide the required ADU loan amount by the estimated available 
borrowing capacity to determine the minimum property value required.

| Calculation | Example |
|---|---:|
| ADU construction cost | \$360,000 |
| Share of construction cost financed | 90% |
| Required loan amount (assuming no subsidy) | \$324,000 |
| Estimated available borrowing capacity | 55% |
| Minimum required property value | \$589,091 |

The general formula is:

$$
V_{\min} = \frac{P}{B}
$$

Where:

- $V_{\min}$ = Minimum required property value
- $P$ = Required ADU loan amount
- $B$ = Weighted average available borrowing capacity

Using the example above:

$$
V_{\min} = \frac{324,000}{0.55} \approx 589,091
$$

If additional financing is required but the estimated available 
borrowing capacity is zero or negative, no homeowners pass the 
equity eligibility screen. This can occur if assumed existing mortgage 
debt equals or exceeds the maximum borrowing limit.

**Step 3c: Estimate the distribution of home values**

We use three ACS tables to estimate the distribution of home values 
within each geography.

| ACS table | Variable |
|---|---|
| B25076 | Lower quartile (25th percentile) home value |
| B25077 | Median (50th percentile) home value |
| B25078 | Upper quartile (75th percentile) home value |

These tables provide three points in the home value distribution, 
rather than a complete distribution of individual property values.

For example, consider a hypothetical county with the following 
home values:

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

However, these data do not directly tell us what percentage of homes 
are valued above our required threshold of \$589,091.

To estimate this percentage, we fit a log-normal distribution using 
the three published quartiles.

We use a log-normal distribution because property values are positive 
and can have a right-skewed distribution, with a relatively small 
proportion of particularly high-value properties.

The center of the distribution is calculated as:

$$
\mu = \ln(Q_{50})
$$

The spread of the distribution is calculated as:

$$
\sigma = \frac{\ln(Q_{75})-\ln(Q_{25})}{1.349}
$$

Where:

- $Q_{25}$ = Lower quartile home value
- $Q_{50}$ = Median home value
- $Q_{75}$ = Upper quartile home value
- $\mu$ = Mean of log-transformed home values
- $\sigma$ = Standard deviation of log-transformed home values
- $1.349$ = Distance between the 25th and 75th percentiles of a 
  standard normal distribution

Where the lower and upper quartiles are equal, the distribution 
reduces to a single value rather than a continuous distribution.

This methodology allows us to estimate the proportion of homes above 
any required property value threshold, even when that threshold is 
not directly published in the ACS.

**Step 3d: Calculate the proportion of homeowners with sufficient equity**

Using the estimated home value distribution, we calculate the 
proportion of homeowners whose property values meet or exceed the 
minimum required property value.

For a continuous log-normal distribution:

$$
p_{\text{equity}} =
1-\Phi\left(\frac{\ln(V_{\min})-\mu}{\sigma}\right)
$$

Where:

- $p_{\text{equity}}$ = Estimated proportion of homeowners with 
  sufficient home equity
- $\Phi$ = Cumulative distribution function of the standard normal 
  distribution
- $V_{\min}$ = Minimum required property value

In the hypothetical county above, approximately 22.2% of homeowners 
would have properties valued at or above the required \$589,091 
threshold under the fitted distribution.

This proportion is subsequently used as the home equity eligibility 
factor in the ADU model.

The estimate represents potential equity-based borrowing capacity, 
rather than the proportion of homeowners who would necessarily 
receive loan approval.

#### Step 4. Estimate household income eligibility

In addition to having sufficient home equity, homeowners must have 
enough income to support the monthly payments associated with an 
ADU construction loan.

We estimate the income required to support the loan using the 
following assumptions:

| Input | Default value | Source |
|---|---:|---|
| Required loan principal | \$324,000 | Calculated in Step 2 |
| Annual borrowing interest rate | 7.5% | Model assumption |
| Loan duration | 20 years | Model assumption |
| Maximum incremental loan payment as a percentage of gross household income | 45% | Model assumption |

**Step 4a: Calculate the monthly loan payment**

We assume the ADU loan is repaid through fixed monthly payments 
over the specified loan duration.

The monthly loan payment is calculated using the standard 
loan amortization formula:

$$
PMT = \frac{P \times r}{1-(1+r)^{-n}}
$$

Where:

- $PMT$ = Monthly loan payment
- $P$ = Loan principal
- $r$ = Monthly interest rate, calculated as the annual interest 
  rate divided by 12
- $n$ = Total number of monthly loan payments

Using our benchmark assumptions:

| Calculation | Value |
|---|---:|
| Loan principal | \$324,000 |
| Annual interest rate | 7.5% |
| Monthly interest rate | 0.625% |
| Loan duration | 20 years |
| Number of monthly payments | 240 |
| Estimated monthly payment | \$2,610 |

At a zero interest rate, we calculate the monthly payment by 
dividing the loan principal by the number of monthly payments:

$$
PMT = \frac{P}{n}
$$

This allows the model to accommodate scenarios involving 
interest-free financing.

**Step 4b: Calculate the minimum annual household income**

We assume that homeowners must be able to make the additional 
ADU loan payment without that payment exceeding 45% of their 
gross household income.

The minimum annual household income is calculated as:

$$
I_{\min} = \frac{12 \times PMT}{d}
$$

Where:

- $I_{\min}$ = Minimum required annual household income
- $PMT$ = Monthly ADU loan payment
- $d$ = Maximum proportion of gross household income allocated 
  to the additional ADU loan payment

Using our benchmark assumptions:

| Calculation | Value |
|---|---:|
| Monthly ADU loan payment | Approximately \$2,610 |
| Annual ADU loan payments | Approximately \$31,321 |
| Maximum payment-to-income ratio | 45% |
| Minimum required annual household income | Approximately \$69,603 |

Therefore, under our benchmark financing assumptions, homeowners 
would need an annual household income of approximately \$69,603 
to pass the income eligibility screen.

This is a simplified incremental payment-to-income calculation, 
rather than a complete lender debt-to-income assessment. Existing 
mortgage payments, car loans, student loans and other household 
debt obligations are not included.

**Step 4c: Calculate the proportion of homeowners meeting the 
minimum income requirement**

We use ACS B25118, which provides the distribution of household 
income by housing tenure, to identify the number of owner-occupied 
households in each published income bracket.

Unlike the home value methodology, which uses a fitted log-normal 
distribution, the income methodology uses the actual published 
income brackets and interpolates within them.

For example, consider a hypothetical geography with the following 
owner household income distribution:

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

Using our minimum annual income requirement of approximately 
\$69,603:

- All households earning \$75,000 or more pass the income screen.
- All households earning less than \$60,000 fail the income screen.
- A proportion of households in the \$60,000 to \$74,999 
  bracket pass the income screen.

Because we do not know the individual incomes of households within 
each bracket, we assume that household incomes are uniformly 
distributed within the bracket.

The proportion of households passing the screen within a 
partially eligible income bracket is calculated as:

$$
p_j = \frac{U_j-I_{\min}}{U_j-L_j}
$$

Where:

- $p_j$ = Proportion of households within income bracket $j$ 
  passing the income screen
- $U_j$ = Upper boundary of income bracket $j$
- $L_j$ = Lower boundary of income bracket $j$
- $I_{\min}$ = Minimum required annual household income

For the \$60,000 to \$75,000 income interval:

$$
p_j = \frac{75,000-69,603}{75,000-60,000}
\approx 0.36
$$

We therefore estimate that approximately 36% of households within 
this income bracket pass the income eligibility screen.

| Income category | Households passing the screen |
|---|---:|
| Below \$60,000 | 0 |
| \$60,000 - \$74,999 | Approximately 540 |
| \$75,000 or more | 5,500 |
| Total eligible households | Approximately 6,040 |

In this hypothetical geography, approximately 60.4% of owner 
households would pass the income eligibility screen.

For the highest published income bracket of \$150,000 or more, 
we assume an upper boundary of \$250,000. This allows us to 
interpolate within the highest income bracket when the required 
income exceeds \$150,000.

This upper boundary is a modeling assumption rather than an 
observed maximum household income.

The resulting proportion of eligible households is used as the 
income eligibility factor in the ADU model, denoted by 
$p_{\text{income}}$.

#### Step 5: Combine physical and financial eligibility

We combine the physical suitability, home equity and household 
income screens to estimate the number of homeowners who could 
potentially construct and finance an ADU.

The general formula is:

$$
N_{\text{eligible}} =
N_{\text{physical}} \times
p_{\text{equity}} \times
p_{\text{income}}
$$

Where:

- $N_{\text{eligible}}$ = Estimated number of physically and 
  financially eligible homes
- $N_{\text{physical}}$ = Estimated number of physically 
  suitable homes from Step 1
- $p_{\text{equity}}$ = Proportion of homeowners passing the 
  home equity screen from Step 3
- $p_{\text{income}}$ = Proportion of homeowners passing the 
  income screen from Step 4

**Rationale for multiplying the eligibility shares**

The ACS provides aggregate distributions of property values and 
household incomes. However, the tables used in our model do not 
identify which individual homeowners simultaneously have sufficient 
home equity and income.

For example, consider a geography where:

| Eligibility measure | Share of homeowners |
|---|---:|
| Sufficient home equity | 50% |
| Sufficient household income | 40% |


We multiply the two proportions as an approximation based 
on statistical independence, with the assumption that it is possible to be "house equity rich" and "income poor" and vice versa. In reality there is likely some correlation between income levels and house equity value. 

$$
p_{\text{joint}} =
p_{\text{equity}} \times p_{\text{income}}
$$

Using the example above:

$$
p_{\text{joint}} = 0.50 \times 0.40 = 0.20
$$

We therefore estimate that 20% of homeowners pass both financial 
eligibility screens.

This produces an estimate within the mathematical bounds of the 
possible overlap, without automatically assuming the maximum 
possible overlap.

For illustration, if a county had 10,000 physically suitable homes:

| Eligibility screen | Calculation | Estimated homes |
|---|---|---:|
| Physically suitable homes | Starting opportunity pool | 10,000 |
| Home equity eligibility | 10,000 x 50% | 5,000 |
| Combined financial eligibility | 5,000 x 40% | 2,000 |

Applying this methodology independently across Pennsylvania 
counties, approximately 89,505 homes pass the combined physical 
and financial eligibility screens.

#### Step 6: Estimate incremental ADU construction

Passing the physical and financial eligibility screens does not 
mean that a homeowner will necessarily construct an ADU.

We therefore apply an incremental uptake rate to estimate the 
proportion of eligible homeowners who would construct an ADU 
over the five-year projection period.

| Input | Default value | Source |
|---|---:|---|
| Five-year incremental ADU uptake rate | 2% | Model assumption |

The general formula is:

$$
\Delta H_{\text{ADU}} =
N_{\text{eligible}} \times u
$$

Where:

- $\Delta H_{\text{ADU}}$ = Additional ADUs constructed over 
  five years
- $N_{\text{eligible}}$ = Estimated number of physically and 
  financially eligible homes
- $u$ = Incremental five-year ADU uptake rate

Using the Pennsylvania benchmark results:

$$
\Delta H_{\text{ADU}} =
89,505 \times 0.02 \approx 1,790
$$

The uptake rate represents additional ADU construction attributable 
to the policy intervention, beyond construction activity already 
captured in the baseline.

It is a cumulative five-year assumption, not an annual uptake rate.

The 2% uptake rate is not empirically estimated using historical 
Pennsylvania ADU construction data. We therefore allow users to 
adjust this assumption to evaluate how different levels of 
homeowner participation would affect housing production.

#### Step 7: Calculate total housing production under the ADU scenario

The additional ADUs are added to the net housing production 
estimated in the baseline scenario.

$$
\Delta H_{\text{scenario}} =
\Delta H_{\text{baseline}} + \Delta H_{\text{ADU}}
$$

The Pennsylvania benchmark results are summarized below.

| Calculation stage | Estimated housing units |
|---|---:|
| Total owner-occupied single-family homes | 3,398,538 |
| Homes passing the physical suitability screen | 1,424,717 |
| Homes passing combined physical and financial screens | 89,505 |
| Additional ADUs at 2% five-year uptake | 1,790 |
| Baseline net housing production over five years | <!--pa:baseline.net-->+30,786<!--/pa--> |
| Total net housing production under the ADU scenario | <!--pa:adu.net-->+32,576<!--/pa--> |

Under our benchmark assumptions, the ADU scenario increases 
five-year net housing production by approximately <!--pa:adu.share-->5.8%<!--/pa--> relative 
to the baseline.

We calculate the scenario independently for each county before 
aggregating the results to the state level. This allows us to 
account for geographic differences in housing types, property 
values, mortgage prevalence and household incomes.

### Limitations

#### Physical suitability and legal eligibility

Our model estimates the number of potentially suitable homes 
using assumed percentages of owner-occupied detached and attached 
single-family housing units.

We do not assess individual parcels or verify whether a specific 
property can accommodate an ADU.

Specifically, the model does not account for:

- Actual parcel area and dimensions.
- Existing building footprints and available outdoor space.
- Minimum setbacks, maximum lot coverage and height restrictions.
- Easements and other restrictions on developable land.
- Site topography, slope and environmental conditions.
- Utility connections and available infrastructure capacity.
- Septic system capacity.
- Fire access and emergency vehicle requirements.
- Parking requirements and local design standards.
- Homeowners' association restrictions.
- Existing structures that could be converted into ADUs.

We also do not establish whether individual properties already 
contain an ADU or whether existing local zoning regulations 
already permit ADU construction.

Consequently, the physical opportunity pool represents an 
approximation of potentially suitable housing stock rather than 
an inventory of parcels that would become newly eligible as a 
direct result of legalization.

A more refined methodology could incorporate parcel boundaries, 
building footprints, zoning regulations and existing ADU permits 
to identify actual newly eligible development sites.

#### Construction costs and subsidy implementation

We estimate ADU construction costs using a uniform cost per 
square foot and an assumed unit size.

The model does not distinguish between different ADU construction 
methods, including:

- Conversion of existing basements, garages or other structures.
- Attached additions to existing homes.
- Newly constructed detached ADUs.
- Modular or prefabricated ADUs.

These construction methods can have substantially different cost 
structures and physical suitability requirements.

We also do not separately estimate local variations in:

- Construction labor and material costs.
- Site preparation and foundation requirements.
- Architectural and engineering expenses.
- Permit and inspection fees.
- Utility connections and infrastructure upgrades.
- Financing costs during construction.
- Construction contingencies.

Our benchmark construction cost of \$600 per square foot is 
a high-cost modeling assumption rather than an empirically 
estimated local construction cost.

As a result, the model may underestimate financial eligibility 
in markets where ADUs can be constructed at substantially lower 
costs, particularly through conversions or prefabricated 
construction methods.

Construction subsidies are modeled as a direct reduction in the 
amount homeowners need to borrow. We do not model grant program 
eligibility criteria, available public funding, the number of 
grants that can be awarded, disbursement timing or administrative 
capacity.

Consequently, the estimated effect of a subsidy is conditional 
on the subsidy being available to the modeled homeowners. It 
does not represent an assessment of whether a government has 
sufficient funding to implement the program at that scale.

#### Home equity and borrowing capacity

Our equity methodology accounts for geographic differences in 
home values and mortgage prevalence but does not observe actual 
outstanding mortgage balances.

Instead, we apply a weighted average borrowing capacity to 
all homeowners within each geography.

For example, in a county where 60% of homeowners have mortgages:

| Homeowner category | Available borrowing capacity | Minimum home value required |
|---|---:|---:|
| Without a mortgage | 85% | \$381,176 |
| With a mortgage | 35% | \$925,714 |
| Model's weighted average | 55% | \$589,091 |

As this example demonstrates, homeowners who own their homes 
outright and homeowners with existing mortgages may have 
substantially different financing requirements.

Applying an average borrowing capacity may underestimate 
eligibility among homeowners who own their properties outright 
and overestimate eligibility among homeowners with substantial 
outstanding mortgage balances.

The overall direction and magnitude of this bias are uncertain.

Our model also does not capture:

- Differences in outstanding mortgage balances across homeowners.
- Existing home equity loans, HELOCs or other property liens.
- Borrower creditworthiness and credit history.
- Lender-specific underwriting requirements.
- Maximum loan amounts imposed by individual lenders.
- Differences between self-reported home values and lender appraisals.
- Homeowners' liquid savings and other financial assets.
- Whether lenders would consider the future value of the property 
  after ADU construction.

Additionally, the ACS home value quartiles describe the broader 
owner-occupied housing stock rather than specifically the subset 
of physically suitable single-family properties.

The model therefore estimates broad equity-based borrowing 
capacity rather than the actual amount individual homeowners 
could obtain from a lender.

#### Estimation of home value distributions

We fit a log-normal distribution using three published ACS home 
value quartiles because individual property values are not 
available in the aggregate tables used by the model.

However, the actual distribution of home values may not follow 
a log-normal distribution.

For example, a geography may contain several distinct housing 
markets, including lower-value rural properties and higher-value 
suburban properties. A single fitted distribution may not 
accurately represent these different markets.

The methodology may also be particularly sensitive when the 
minimum required home value falls substantially above the 
published upper quartile.

In these circumstances, we are extrapolating into the upper 
tail of the fitted distribution rather than relying on directly 
observed property value frequencies.

Consequently, the estimated share of homeowners with sufficient 
property value may be higher or lower than the actual share.

More detailed home value distribution data or property-level 
assessment records could improve this component of the model.

#### Household income and debt-to-income eligibility

Our income eligibility methodology estimates whether homeowners 
earn enough to support the incremental ADU loan payment.

We assume that the monthly ADU loan payment cannot exceed 45% 
of gross household income.

However, a conventional lender debt-to-income assessment 
includes existing debt obligations as well as the proposed 
additional loan payment.

Our model does not account for:

- Existing mortgage principal and interest payments.
- Existing home equity loan payments.
- Property taxes and homeowners' insurance.
- Student loans.
- Vehicle loans.
- Credit card debt.
- Other recurring household debt obligations.

For example, a household earning \$100,000 annually may pass 
our incremental income screen because the estimated ADU loan 
payment represents approximately 31.3% of gross household income.

However, if the homeowner already allocates 25% of gross 
household income to existing debt payments, the combined 
debt-to-income ratio would be approximately 56.3%.

Such a household could pass our model's income screen while 
failing a lender's actual underwriting requirements.

Additionally, we do not verify whether homeowners have sufficient 
cash savings to finance the remaining 10% of construction costs.

Under our benchmark assumptions, this would require a homeowner 
cash contribution of \$36,000, independent of the modeled 
\$324,000 loan.

These omissions may overestimate the proportion of homeowners 
who could finance ADU construction.

Conversely, the model does not incorporate potential rental 
income from the completed ADU, alternative financing products 
or financing from other household assets. These omissions may 
underestimate financing capacity for some households.

The income screen should therefore be interpreted as a simplified 
indicator of payment capacity rather than a prediction of 
actual loan approval.

#### Household income distribution assumptions

We assume that household incomes are uniformly distributed 
within each published ACS income bracket.

For example, within the \$60,000 to \$75,000 income interval, 
we assume households are distributed evenly across the 
\$15,000 range.

The actual distribution may be concentrated toward the lower 
or upper end of the interval.

We also assume an upper boundary of \$250,000 for the highest 
published income bracket of \$150,000 or more.

This does not capture households earning above \$250,000 
accurately and may underestimate eligibility when particularly 
high household incomes are required.

The effect of these assumptions becomes more significant when 
the minimum required income falls within a wide or open-ended 
income bracket.

#### Combined physical and financial eligibility

Our methodology multiplies the physical suitability, home equity 
and household income eligibility factors to estimate the number 
of homeowners meeting all three criteria.

This assumes that the financial eligibility factors are 
statistically independent and that the physically suitable 
subset has similar financial characteristics to the broader 
owner-occupied housing stock.

In practice, these characteristics may be correlated.

For example:

- Higher-income homeowners may own higher-value properties.
- Higher-income homeowners may also have larger outstanding 
  mortgage balances.
- Homeowners who own their homes outright may have substantial 
  equity but relatively low retirement incomes.
- Larger lots may be associated with higher property values.
- Attached and detached homeowners may have different income 
  and mortgage profiles.

The aggregate ACS tables used in the model do not allow us to 
observe these relationships at the individual household level.

As a result, multiplying the eligibility shares may either 
overestimate or underestimate the number of households meeting 
all criteria simultaneously.

Although our independence approximation produces an estimate 
within the mathematical bounds of the possible financial 
eligibility overlap, this does not establish that it is the 
most likely estimate.

More detailed household-level data could allow us to model 
the joint distribution of income, property values, mortgage 
balances and physical suitability more accurately.

#### Homeowner behavior and incremental uptake

Our model applies a fixed five-year incremental uptake rate 
of 2% to homeowners passing the physical and financial 
eligibility screens.

This is a behavioral assumption rather than an empirically 
estimated response to ADU legalization in Pennsylvania.

We do not explicitly model the factors that influence whether 
an eligible homeowner would actually construct an ADU.

These factors include:

- Homeowner preferences and interest in constructing an ADU.
- Expected rental income and financial returns.
- Demand for ADUs from prospective tenants.
- Whether the ADU would be used for family members or rented 
  to the general public.
- Willingness to assume additional mortgage debt.
- Willingness to take on landlord responsibilities.
- Construction disruption and inconvenience.
- Expected duration of homeownership.
- Contractor availability and construction capacity.
- Difficulty obtaining financing and development approvals.
- Time required for design, permitting and construction.

The model also does not independently estimate the difference 
between existing ADU construction activity and the additional 
activity attributable to a particular policy reform.

Instead, we define the uptake assumption as incremental to 
the baseline in order to avoid intentionally counting existing 
construction activity twice.

However, without historical permit data and information on 
existing local ADU regulations, we cannot verify that all 
modeled additional ADUs would be attributable to the proposed 
intervention.

A more refined methodology could estimate uptake rates using 
historical ADU permit data from jurisdictions before and after 
legalization, controlling for other policy changes and local 
housing market conditions.

#### Interpretation of housing production and affordability

The model estimates the number of additional housing units 
that could be constructed under a specified set of assumptions.

It does not predict:

- Whether individual eligible homeowners will construct an ADU.
- When during the five-year period construction would occur.
- Whether all initiated ADUs will be completed.
- Whether completed ADUs will be made available for long-term 
  rental housing.
- The rents that completed ADUs would command.
- The affordability of completed ADUs for low- and middle-income 
  households.
- The effect of additional ADU supply on broader local housing 
  market rents or prices.

The estimated number of additional ADUs should therefore be 
interpreted as a conditional housing supply scenario rather 
than a guaranteed construction forecast or a direct estimate 
of additional affordable housing.

Our methodology is intended to provide a transparent, 
geographically scalable framework for comparing the potential 
housing supply implications of ADU policy reforms, while 
allowing users to test alternative assumptions as more 
detailed local data become available.

### Transit density

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Radius around major stops](https://www.transit.dot.gov/regulations-and-guidance/transportation-planning/nci-charrette-system-guide-transit-oriented) | 0.5 miles | 0.25 miles to 1 miles | FTA uses a typical half-mile walk. Compare half and double that radius. Straight-line proximity cannot capture barriers. |
| Net extra homes per lot | 2 units | 1 units to 3 units | Two extra homes per redeveloped lot. Test one to three. |
| [Additional redevelopment](https://www.lewis.ucla.edu/2025/07/30/95-low-rise-multifamily-with-tobias-peter) | 1% | 0.5% to 2% | One percent of lots near stations redevelop in five years. Seattle's rezoned low-rise areas grew about 2.5% a year, and other cases 1% to 2.5% (UCLA Lewis Center, 2025). Test half and double. |

Permit enough additional height or floor area near major stations for three dwellings where there was one. The scenario counts only the two net additional homes on a redeveloped lot. Actual building envelopes, current zoning, parking, setbacks and financing are unknown.

A major stop is a tram, streetcar, light rail, subway, metro or rail location identified by GTFS route type 0, 1 or 2. Fixed rail infrastructure is a consistent way to describe a station using the available data. It excludes high-frequency bus corridors and may include infrequent rail. We exclude entrances, internal nodes and boarding areas, group platforms by feed and parent station or stop ID, then combine nearby station representatives within 80 meters in each county. That short-walk threshold is a team approximation. It can combine different stations or split large ones.

With N stations, land area A in square kilometers and radius d in kilometers, estimate the nearby share as **1 − exp(−N × π × d² ÷ A)**. Multiply miles by 1.609344. This random-placement formula limits coverage to 100% and approximates overlap. It treats lots as uniformly distributed. It can overstate coverage where stations cluster and miss homes close to a station across a boundary.

Count both renter- and owner-occupied single-family structures, plus vacant units in those structure categories. Treat one housing unit as one potential lot. Multiply those homes by the nearby share, extra units and incremental redevelopment. The model estimates roughly 529,635 nearby lots. Two extra homes on 1% of them yield 10,593 additions.

Eight counties have 583 qualifying locations. Another 46 have stop records but no qualifying station. Thirteen counties containing 230,349 homes have no observed records. Their transit increment is unavailable. The comparison includes their baseline and makes no extrapolation of extra homes to them.

### Development fees

| Input | Setting | Test limits | Why this choice |
| --- | --- | --- | --- |
| [Market cap rate](https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf) | 5.5% | 5% to 6% | US apartment cap rates averaged 5.8% in early 2026 (CBRE). Test half a point either way. |
| [Development premium](https://www.mmcginvest.com/post/from-pro-forma-to-value-converting-development-cash-flows-into-a-defensible-feasibility-study) | 1.5% | 1% to 2% | Developers usually aim for 1.5 to 2 points above the market cap rate (MMCG, an industry source). Test 1 to 2. |
| [Occupied share](https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf) | 95% | 90% to 100% | US apartment vacancy was 4.8% in early 2026 (CBRE). Test 90% to 100%. |
| [Operating expense share](https://www.naahq.org/sites/default/files/2022-10/2021%20Income_Expense%20IQ%20Executive%20Summary.pdf) | 35% | 25% to 45% | With 95% occupancy, a 35% cost share leaves 62% of rent as income. The industry average was 60% of potential rent in 2021 (National Apartment Association). Test 25% to 45%. |
| [Permit valuation multiplier](https://www.census.gov/construction/bps/methodology.html) | 1× | 0.75× to 1.25× | BPS valuation is a cost proxy. Stress a quarter below and above it because estimates can differ from actual costs. Keep the original nominal dollars. |
| Other soft costs | $0/unit | $0/unit to $50,000/unit | Land and other costs beyond the permit value and fees. Zero keeps the permit value as the whole construction cost. Test up to $50,000 per home. |
| [Development fees](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/main/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | $50,000/unit | Fixed | Required fee before reform across all major categories. Local charges may differ. |
| [Reduction in fees](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/main/docs/CHALLENGE_SPEC.md#benchmark-policy-scenarios) | $25,000/unit | Fixed | The benchmark halves $50,000. A different reduction is an exploratory variant. |
| [Rental opportunity multiplier](https://api.census.gov/data/2023/acs/acs5/groups/B25032.html) | 1× | 0.5× to 1.5× | Use projected construction times renter share as a reference pool of proposals. Half and one-and-a-half times that pool test its uncertain scale. Census measures tenure only. |

## 2.3.2 Development Fee Reduction Scenario Calculations

Our methodology estimates the number of additional housing units that
could be constructed over five years as a result of reducing development
fees. We estimate the financial feasibility of rental housing development
before and after the fee reduction, and use the change in financial
feasibility to estimate additional housing production.

The underlying assumption is that some housing projects are not
financially feasible under existing development costs but could
become feasible if those costs were reduced.

#### Step 1: Determine the required developer return

We use yield on cost as the primary financial metric for determining
whether a rental housing development is financially feasible.

Yield on cost measures the annual stabilized net operating income
(NOI) generated by a completed property relative to the total cost
of developing it.

$$
YOC = \frac{NOI}{TDC}
$$

Where:

- $YOC$ = Yield on cost
- $NOI$ = Annual stabilized net operating income
- $TDC$ = Total development cost

Developers typically require a higher yield on cost than the
capitalization rate of an existing, stabilized property to compensate
for the additional risks associated with developing a new property.

A capitalization rate, or cap rate, represents the annual net
operating income of a property relative to its market value.

$$
CapRate = \frac{NOI}{V}
$$

Where $V$ is the market value of the property.

We calculate the minimum required developer yield on cost by adding
a development premium to the assumed market cap rate.

$$
YOC_{\text{required}} = CapRate + D
$$

Where:

- $YOC_{\text{required}}$ = Minimum required yield on cost
- $CapRate$ = Assumed market capitalization rate
- $D$ = Development premium

We use the following benchmark assumptions:

| Input | Default value | Source |
|---|---:|---|
| Market capitalization rate | 5.5% | Model assumption |
| Development premium | 1.5 percentage points | Model assumption |
| Required yield on cost | 7.0% | Calculated |

Using our benchmark assumptions:

$$
YOC_{\text{required}} = 5.5\% + 1.5\% = 7.0\%
$$

This means that, for every \$100,000 invested in developing a
housing unit, the developer would require at least \$7,000 in
annual stabilized net operating income.

For example:

| Total development cost per unit | Minimum annual NOI required |
|---|---:|
| \$100,000 | \$7,000 |
| \$150,000 | \$10,500 |
| \$200,000 | \$14,000 |
| \$250,000 | \$17,500 |
| \$300,000 | \$21,000 |

Under this methodology, a development is considered financially
feasible if its estimated yield on cost meets or exceeds the
required yield of 7%.

Both the market cap rate and development premium are adjustable
inputs, allowing users to test different market conditions and
developer return requirements.

We use this simplified financial screening methodology rather than
a full development underwriting model because detailed project-level
cash flows, financing structures and developer return requirements
are not consistently available across geographies.

#### Step 2: Estimate annual net operating income

We use ACS B25056 to obtain the distribution of monthly contract
rents within each geography (as explained in baseline section).

Contract rent represents the monthly rent agreed upon between the
tenant and landlord. We use this measure as a proxy for the rental
income that a newly constructed housing unit could generate.

However, gross potential rental income does not represent the
income available to the property owner after accounting for vacancy
and operating expenses.

We therefore use the following assumptions to estimate annual
net operating income:

| Input | Default value | Source |
|---|---:|---|
| Monthly contract rent | Varies by geography and rent bracket | ACS B25056 |
| Stabilized occupancy rate | 95% | Model assumption |
| Operating expense ratio | 35% | Model assumption |

The occupancy rate accounts for periods during which a housing unit
may be vacant and therefore not generating rental income.

The operating expense ratio represents the proportion of effective
rental income used to operate and maintain the property.

Annual net operating income is calculated as:

$$
NOI = 12 \times R \times O \times (1-E)
$$

Where:

- $NOI$ = Annual net operating income per housing unit
- $R$ = Monthly contract rent
- $O$ = Stabilized occupancy rate
- $E$ = Operating expense ratio

For example, consider a rental housing unit with a monthly rent
of \$1,800.

| Calculation | Annual amount |
|---|---:|
| Monthly contract rent | \$1,800 |
| Annual potential rental income | \$21,600 |
| Vacancy loss at 5% | -\$1,080 |
| Effective annual rental income | \$20,520 |
| Operating expenses at 35% | -\$7,182 |
| Annual net operating income | \$13,338 |

The annual NOI is therefore:

$$
NOI = 12 \times 1,800 \times 0.95 \times (1-0.35)
$$

$$
NOI = 13,338
$$

Under our benchmark assumptions, a housing unit renting for
\$1,800 per month generates approximately \$13,338 in annual
net operating income.

If the total development cost of this housing unit were \$200,000,
its estimated yield on cost would be:

$$
YOC = \frac{13,338}{200,000} = 6.67\%
$$

Because this is below the required yield on cost of 7%, the
development would not pass our financial feasibility screen.

However, if development costs were reduced by \$25,000, the
estimated yield on cost would increase to:

$$
YOC = \frac{13,338}{175,000} = 7.62\%
$$

The same housing unit would now pass the financial feasibility
screen without requiring an increase in monthly rent.

This illustrates the mechanism through which reducing development
fees could make previously infeasible housing developments
financially viable.

#### Step 3: Estimate development costs before and after fee reduction

We use Building Permits Survey (BPS) valuation data to estimate
construction costs per housing unit (as explained in the data
sources section).

The construction cost proxy is calculated by dividing the total
reported value of residential construction permits by the total
number of housing units authorized over the 2021–2025 period.

We prioritize valuations for residential buildings containing five
or more units, where sufficient observations are available, because
these buildings are more representative of multifamily rental
housing development.

Where insufficient local multifamily permit data are available,
we use the broader building-type or geographic cost estimates
described in the data sources section.

We then incorporate additional development costs and the assumed
development fee.

| Input | Default value | Source |
|---|---:|---|
| Construction cost per housing unit | Varies by geography | BPS permit valuation |
| Construction cost multiplier | 1.0 | Model assumption |
| Other soft costs per unit | \$0 | Adjustable model assumption |
| Existing development fee per unit | \$50,000 | Scenario assumption |
| Development fee reduction | 50% | Scenario assumption |
| Development fee savings per unit | \$25,000 | Calculated |

The construction cost multiplier allows users to adjust the BPS
valuation proxy if they believe that permit valuations underestimate
or overestimate actual construction costs.

For example, applying a multiplier of 1.25 increases the estimated
construction cost by 25%.

Other soft costs can be entered separately to account for additional
development expenses that may not be captured in the BPS valuation.

**Step 3a: Calculate development costs before fee reduction**

$$
TDC_{\text{before}} =
(C_{\text{BPS}} \times M) + S + F
$$

Where:

- $TDC_{\text{before}}$ = Estimated development cost per unit
  before fee reduction
- $C_{\text{BPS}}$ = Construction cost proxy per unit derived
  from BPS permit valuations
- $M$ = Construction cost multiplier
- $S$ = Additional soft costs per unit
- $F$ = Existing development fee per unit

**Step 3b: Calculate development costs after fee reduction**

$$
TDC_{\text{after}} = TDC_{\text{before}} - \Delta F
$$

Where:

- $TDC_{\text{after}}$ = Estimated development cost per unit
  after fee reduction
- $\Delta F$ = Development fee savings per unit

For example, Philadelphia County has an estimated construction
cost proxy of \$149,059 per housing unit.

| Calculation | Before fee reduction | After fee reduction |
|---|---:|---:|
| BPS construction cost proxy | \$149,059 | \$149,059 |
| Construction cost multiplier | 1.0 | 1.0 |
| Additional soft costs | \$0 | \$0 |
| Development fee | \$50,000 | \$25,000 |
| Total modeled development cost | \$199,059 | \$174,059 |

The development fee reduction decreases the modeled development
cost by \$25,000 per unit, or approximately 12.6%.

We apply the same benchmark fee reduction across geographies to
provide a consistent policy scenario for comparison.

The assumed \$50,000 development fee is not derived from a survey
of actual local development fee schedules. It represents a
hypothetical policy input that users can adjust.

Similarly, the resulting development cost is a simplified proxy
rather than a comprehensive project development budget.

#### Step 4: Calculate the minimum rent required for financial feasibility

Once we have estimated development costs and the minimum required
developer return, we calculate the minimum monthly rent a housing
unit would need to generate to pass the financial feasibility
screen.

We refer to this as the break-even rent.

In this model, break-even rent does not mean the rent at which
a property generates zero profit. It represents the minimum rent
required to achieve the developer's assumed target yield on cost.

We begin with our yield on cost formula:

$$
YOC = \frac{NOI}{TDC}
$$

Substituting our annual NOI calculation:

$$
YOC =
\frac{12 \times R \times O \times (1-E)}{TDC}
$$

Rearranging this equation to solve for monthly rent:

$$
R_{\min} =
\frac{TDC \times YOC_{\text{required}}}
{12 \times O \times (1-E)}
$$

Where:

- $R_{\min}$ = Minimum monthly rent required for financial
  feasibility
- $TDC$ = Estimated development cost per housing unit
- $YOC_{\text{required}}$ = Minimum required developer yield
  on cost
- $O$ = Stabilized occupancy rate
- $E$ = Operating expense ratio

We calculate the break-even rent separately before and after the
development fee reduction.

Using the Philadelphia County example:

**Step 4a: Calculate break-even rent before fee reduction**

$$
R_{\min,\text{before}} =
\frac{199,059 \times 0.07}
{12 \times 0.95 \times (1-0.35)}
$$

$$
R_{\min,\text{before}} \approx 1,880
$$

Before the fee reduction, a newly constructed housing unit would
need to generate approximately \$1,880 in monthly rent to meet
the developer's required yield on cost.

**Step 4b: Calculate break-even rent after fee reduction**

$$
R_{\min,\text{after}} =
\frac{174,059 \times 0.07}
{12 \times 0.95 \times (1-0.35)}
$$

$$
R_{\min,\text{after}} \approx 1,644
$$

After the fee reduction, a newly constructed housing unit would
need to generate approximately \$1,644 in monthly rent to meet
the same required yield on cost.

| Calculation | Before fee reduction | After fee reduction |
|---|---:|---:|
| Development cost per unit | \$199,059 | \$174,059 |
| Required yield on cost | 7.0% | 7.0% |
| Minimum annual NOI required | \$13,934 | \$12,184 |
| Stabilized occupancy | 95% | 95% |
| Operating expense ratio | 35% | 35% |
| Break-even monthly rent | \$1,880 | \$1,644 |

The development fee reduction therefore decreases the minimum
rent required for financial feasibility by approximately
\$236 per month.

This means that housing units capable of generating monthly
rents between approximately \$1,644 and \$1,880 would not
have passed the financial feasibility screen before the fee
reduction but would pass it afterward.

Importantly, this does not mean that rents for newly constructed
housing units would necessarily decrease by \$236 per month.

The calculation measures a reduction in the minimum rent required
to support development, rather than a prediction of the rent
developers would actually charge tenants.

#### Step 5: Estimate the proportion of financially feasible rents

We use ACS B25056 to estimate the distribution of monthly
contract rents within each geography.

Rather than evaluating financial feasibility using only the
median rent, we evaluate it across the published distribution
of rents.

We selected this approach because rental housing markets contain
units at a range of rental prices. A development cost reduction
may make a portion of the rental market financially feasible
even if the median rent remains below the required threshold.

For example, consider a hypothetical county with the following
distribution of monthly contract rents:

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

This is a simplified illustrative distribution rather than
actual Philadelphia County data.

We exclude households reporting no cash rent from the denominator
because these households do not provide an observed cash rental
income against which to assess development feasibility.

**Step 5a: Estimate the feasible rent share before fee reduction**

Using the break-even rent of approximately \$1,880:

- All observed monthly rents of \$2,000 or more pass the
  financial feasibility screen.
- All observed monthly rents below \$1,500 fail the screen.
- A proportion of rents within the \$1,500–\$1,999 bracket
  pass the screen.

Because we do not observe individual rents within each published
ACS bracket, we assume that rents are uniformly distributed
within the bracket.

For a partially eligible rent bracket, we calculate the
proportion of rents meeting the threshold as:

$$
p_j =
\frac{U_j-R_{\min}}{U_j-L_j}
$$

Where:

- $p_j$ = Proportion of rents within bracket $j$ passing
  the financial feasibility screen
- $U_j$ = Upper boundary of rent bracket $j$
- $L_j$ = Lower boundary of rent bracket $j$
- $R_{\min}$ = Break-even monthly rent

For the \$1,500 to \$2,000 rent interval:

$$
p_j =
\frac{2,000-1,880}{2,000-1,500}
= 0.24
$$

We therefore estimate that 24% of observed rents within this
bracket pass the financial feasibility screen.

Because this bracket contains 2,000 rental households:

$$
2,000 \times 0.24 = 480
$$

| Rent category | Number passing the feasibility screen |
|---|---:|
| Below \$1,500 | 0 |
| \$1,500–\$1,999 | 480 |
| \$2,000 or more | 2,000 |
| Total feasible rent observations | 2,480 |

The estimated feasible rent share before the reform is:

$$
p_{\text{before}} =
\frac{2,480}{10,000} = 24.8\%
$$

**Step 5b: Estimate the feasible rent share after fee reduction**

After the fee reduction, the minimum required rent decreases
to approximately \$1,644.

Using the same rent distribution, a larger proportion of rents
within the \$1,500–\$1,999 bracket now meet the minimum
financial feasibility threshold.

$$
p_j =
\frac{2,000-1,644}{2,000-1,500}
= 0.712
$$

We estimate that 71.2% of rents within this bracket now pass
the financial feasibility screen.

$$
2,000 \times 0.712 = 1,424
$$

| Rent category | Before fee reduction | After fee reduction |
|---|---:|---:|
| Below \$1,500 | 0 | 0 |
| \$1,500–\$1,999 | 480 | 1,424 |
| \$2,000 or more | 2,000 | 2,000 |
| Total feasible rent observations | 2,480 | 3,424 |
| Feasible rent share | 24.8% | 34.24% |

The estimated increase in the feasible rent share is:

$$
\Delta p = 34.24\%-24.8\% = 9.44\%
$$

The fee reduction increases the proportion of observed rents
that could support financially feasible development by
9.44 percentage points in this hypothetical example.

The general formula for calculating the feasible rent share is:

$$
p_{\text{feasible}} =
\frac{\sum_{j=1}^{J} N_j \times p_j}
{\sum_{j=1}^{J} N_j}
$$

Where:

- $N_j$ = Number of cash-rent households in rent bracket $j$
- $p_j$ = Proportion of rents in bracket $j$ meeting the
  break-even threshold
- $J$ = Number of published cash-rent brackets

For rent brackets entirely above the break-even rent, $p_j = 1$.

For rent brackets entirely below the break-even rent, $p_j = 0$.

For rent brackets containing the break-even rent, we use linear
interpolation to estimate $p_j$.

For the highest published ACS rent bracket of \$3,500 or more,
we assume an upper boundary of \$5,000. This allows us to
interpolate within the highest bracket when the break-even
rent exceeds \$3,500.

The \$5,000 upper boundary is a model assumption rather than
an observed maximum rent.

**Step 5c: Calculate the increase in financial feasibility**

We calculate the difference between the feasible rent shares
before and after the development fee reduction.

$$
\Delta p =
p_{\text{after}}-p_{\text{before}}
$$

Where:

- $p_{\text{before}}$ = Estimated proportion of observed cash
  rents that support development before the fee reduction
- $p_{\text{after}}$ = Estimated proportion of observed cash
  rents that support development after the fee reduction
- $\Delta p$ = Additional share of the rent distribution
  supporting financially feasible development

Using the actual Philadelphia County benchmark results:

| Metric | Before fee reduction | After fee reduction |
|---|---:|---:|
| Break-even monthly rent | \$1,880 | \$1,644 |
| Estimated feasible rent share | 13.9% | 20.5% |

The estimated feasible rent share increases by approximately
6.6 percentage points.

These percentages describe the proportion of observed cash rents
that meet the modeled financial threshold. They do not directly
measure the proportion of actual development proposals that are
financially feasible.

#### Step 6: Estimate the potential rental development opportunity pool

The preceding calculation tells us how much the financially
feasible portion of the rental market expands as a result of
reducing development fees.

However, it does not tell us how many additional housing units
would actually be constructed.

To translate the change in financial feasibility into additional
housing production, we first need to estimate the scale of
potential development activity within each geography.

**Step 6a: Identify baseline gross housing additions**

We use the projected five-year gross housing additions from the
baseline model (as explained in baseline section).

Gross additions represent the number of newly constructed housing
units before subtracting estimated housing losses.

This is different from net housing additions, which account for
demolitions, conversions and other housing losses.

For example:

| Baseline calculation | Housing units |
|---|---:|
| Gross housing additions over five years | 10,000 |
| Estimated housing losses over five years | 2,000 |
| Net housing additions over five years | 8,000 |

We use the 10,000 gross additions rather than the 8,000 net
additions because we are estimating opportunities associated
with new construction activity.

Housing losses reduce the overall housing stock but do not
necessarily reduce the number of potential new development
opportunities by the same amount.

Using net additions could therefore understate development
activity in areas experiencing both substantial construction
and substantial housing losses.

**Step 6b: Estimate the rental share of housing development**

Our financial feasibility methodology evaluates rental housing
development because it uses rental income and yield on cost.

However, baseline gross housing additions include both rental
and owner-occupied housing units.

We therefore use the proportion of existing occupied housing
units that are renter-occupied as a proxy for the share of
potential construction activity associated with rental housing.

For example, consider a county with the following housing tenure
distribution:

| Housing tenure | Occupied housing units |
|---|---:|
| Owner-occupied housing units | 60,000 |
| Renter-occupied housing units | 40,000 |
| Total occupied housing units | 100,000 |

The renter share is calculated as:

$$
s_{\text{rental}} =
\frac{40,000}{100,000} = 40\%
$$

If the county has projected gross housing additions of 10,000
units over five years, we estimate that 40% of this activity
could represent rental housing development opportunities.

$$
10,000 \times 0.40 = 4,000
$$

We recognize that the tenure distribution of existing housing
stock may differ from the tenure distribution of newly
constructed housing. However, we use this measure as a
geographically consistent proxy because data on future rental
development activity are not available in the model.

**Step 6c: Calculate the rental development opportunity pool**

We introduce an opportunity multiplier to allow users to adjust
the estimated scale of potential development opportunities.

| Input | Default value | Source |
|---|---:|---|
| Five-year gross housing additions | Varies by geography | Baseline model |
| Renter share of occupied housing | Varies by geography | ACS tenure data |
| Opportunity pool multiplier | 1.0 | Model assumption |

The general formula is:

$$
Q =
G_{\text{baseline}}
\times s_{\text{rental}}
\times M_{\text{opportunity}}
$$

Where:

- $Q$ = Estimated rental development opportunity pool
- $G_{\text{baseline}}$ = Projected five-year gross housing
  additions from the baseline model
- $s_{\text{rental}}$ = Proportion of occupied housing units
  that are renter-occupied
- $M_{\text{opportunity}}$ = Adjustable opportunity pool
  multiplier

Using the example above:

$$
Q = 10,000 \times 0.40 \times 1.0 = 4,000
$$

We therefore estimate an opportunity pool equivalent to 4,000
potential rental housing units over five years.

The opportunity multiplier allows users to test whether the
potential development opportunity pool could be larger or
smaller than suggested by baseline construction activity.

| Opportunity multiplier | Estimated opportunity pool |
|---|---:|
| 0.5 | 2,000 |
| 1.0 | 4,000 |
| 1.5 | 6,000 |
| 2.0 | 8,000 |

The opportunity pool should not be interpreted as an observed
inventory of proposed housing units, stalled developments or
available construction sites.

Instead, it is a proxy for the scale of potential rental
housing development activity within the geography.

#### Step 7: Translate the increase in financial feasibility into
additional housing production

Once we have estimated the potential development opportunity
pool, we apply the change in the feasible rent share to estimate
the number of additional housing units that could be constructed.

$$
\Delta H_{\text{fee}} =
Q \times
(p_{\text{after}}-p_{\text{before}})
$$

Where:

- $\Delta H_{\text{fee}}$ = Additional housing units resulting
  from the development fee reduction
- $Q$ = Estimated rental development opportunity pool
- $p_{\text{after}}$ = Feasible rent share after the fee reduction
- $p_{\text{before}}$ = Feasible rent share before the fee reduction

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

$$
\Delta H_{\text{fee}} =
4,000 \times (0.30-0.20)
$$

$$
\Delta H_{\text{fee}} = 400
$$

Under these assumptions, reducing development fees would result
in an estimated 400 additional housing units over five years.

**Rationale for using the difference in feasible shares**

The difference-based methodology avoids the instability of
dividing by a small or zero initial feasible share.

For an opportunity pool of 4,000 units:

| Feasible share before | Feasible share after | Increase in feasible share | Additional units |
|---|---:|---:|---:|
| 20% | 30% | 10 percentage points | 400 |
| 5% | 15% | 10 percentage points | 400 |
| 1% | 11% | 10 percentage points | 400 |
| 0% | 10% | 10 percentage points | 400 |

Unlike the original ratio-based approach, the calculation
continues to operate when the initial feasible share is zero.

Because the difference between two feasible shares cannot exceed
100 percentage points, the estimated additional housing production
cannot exceed the specified opportunity pool.

This provides a mathematical bound on estimated housing production,
given the selected opportunity pool.

However, this bound does not independently establish that the
opportunity pool reflects actual development capacity.

Our methodology assumes that each newly feasible unit-equivalent
opportunity translates into one additional completed housing
unit within the five-year projection period.

Unlike the ADU and TOD scenarios, we do not apply a separate
behavioral uptake or development completion factor after estimating
the number of newly feasible opportunities.

This is an important modeling assumption. Financial feasibility
is a necessary condition for many developments to proceed, but
it does not guarantee that a development will be initiated or
completed.

The relationship between the feasible rent share and actual
housing production has not been empirically calibrated using
observed development activity following fee reductions.

#### Step 8: Calculate the development fee reduction scenario results

Using the Philadelphia County benchmark, the model produces
the following results:

| Calculation stage | Benchmark result |
|---|---:|
| BPS construction valuation proxy per unit | \$149,059 |
| Development fee before reform | \$50,000 |
| Development fee after reform | \$25,000 |
| Development cost before reform | \$199,059 |
| Development cost after reform | \$174,059 |
| Required yield on cost | 7.0% |
| Break-even monthly rent before reform | \$1,880 |
| Break-even monthly rent after reform | \$1,644 |
| Reduction in break-even monthly rent | Approximately \$236 |
| Feasible rent share before reform | 13.9% |
| Feasible rent share after reform | 20.5% |
| Increase in feasible rent share | Approximately 6.6 percentage points |
| Estimated rental development opportunity pool | <!--pa:phl.pool-->6,574<!--/pa--> |
| Estimated additional housing units | <!--pa:phl.fees-->435<!--/pa--> |

Using the displayed rounded values:

$$
\Delta H_{\text{fee}} =
<!--pa:phl.pool-->6,574<!--/pa--> \times (0.205-0.139)
$$

$$
\Delta H_{\text{fee}} \approx <!--pa:phl.rough-->434<!--/pa-->
$$

The model calculates <!--pa:phl.fees-->435<!--/pa--> additional housing units using the
underlying unrounded values.

We calculate the development fee reduction scenario independently
for each Pennsylvania county before aggregating the results to
the state level.

This allows us to account for geographic differences in construction
costs, rental income distributions, renter shares and baseline
housing production.

Philadelphia's pool uses the <!--pa:phl.method-->recent building pace<!--/pa--> for gross additions (baseline Step 3).

Across Pennsylvania, our benchmark methodology estimates <!--pa:fees.delta-->+2,532<!--/pa-->
additional housing units resulting from the development fee
reduction.

#### Step 9: Calculate total housing production under the fee
reduction scenario

We add the estimated additional housing units resulting from
the fee reduction to the baseline net housing production.

$$
\Delta H_{\text{scenario}} =
\Delta H_{\text{baseline}} + \Delta H_{\text{fee}}
$$

Where:

- $\Delta H_{\text{scenario}}$ = Total net housing production
  under the development fee reduction scenario
- $\Delta H_{\text{baseline}}$ = Projected net housing production
  without the policy intervention
- $\Delta H_{\text{fee}}$ = Additional housing production
  resulting from the development fee reduction

The Pennsylvania benchmark results are summarized below:

| Calculation stage | Estimated housing units |
|---|---:|
| Baseline net housing production over five years | <!--pa:baseline.net-->+30,786<!--/pa--> |
| Additional housing units resulting from fee reduction | <!--pa:fees.delta-->+2,532<!--/pa--> |
| Total net housing production under fee reduction scenario | <!--pa:fees.net-->+33,318<!--/pa--> |

The estimated percentage increase in housing production relative
to the baseline is:

$$
\frac{\text{Fee-cut additions}}{\text{Baseline net additions}} \times 100
$$

Under our benchmark assumptions, reducing development fees by
\$25,000 per housing unit increases projected five-year net
housing production in Pennsylvania by approximately <!--pa:fees.share-->8.2%<!--/pa-->
relative to the baseline.

This represents an increase in the modeled number of net
additional housing units over five years, rather than the same
increase in the overall existing housing stock.

The estimated production increase is conditional on our
construction cost, rental income, developer return and
development opportunity assumptions.


### 2.3.3 Limitations

#### Construction cost estimates and total development costs

We use Building Permits Survey valuation data to estimate
construction costs per housing unit because they provide a
standardized and geographically differentiated measure of
residential construction activity.

However, permit valuations are not equivalent to audited
construction expenditures or comprehensive development budgets.

The accuracy and completeness of permit valuations may vary
across reporting jurisdictions.

For example, some jurisdictions may use standardized valuation
schedules to calculate permit fees, while others may rely on
estimated construction costs submitted by applicants.

These differences may affect comparisons between geographies.

The BPS valuation data also reflect the particular mix of
projects receiving permits within each geography during the
selected historical period.

We do not control for differences in:

- Building height and density.
- Unit sizes and bedroom configurations.
- Construction materials and structural systems.
- Building quality and amenities.
- Site characteristics and foundation requirements.
- Parking structures and underground parking.
- Affordable versus market-rate housing developments.
- Local labor availability and construction productivity.

Because we use an aggregate valuation per housing unit, we
cannot observe the distribution of construction costs across
individual development projects.

For example, a county with an average construction valuation
of \$150,000 per unit may contain both relatively inexpensive
low-rise developments and substantially more expensive high-rise
developments.

Our model applies the same cost proxy to the rental income
distribution within that geography, rather than matching
individual projects to their corresponding costs and achievable
rents.

Where local multifamily permit data are insufficient, we use
broader building-type or geographic averages. These substitute
values may not reflect actual local multifamily construction
costs.

We also pool permit valuations over the 2021–2025 period without
fully adjusting the underlying valuations to a common price year.

Changes in construction labor costs, material prices and general
inflation during this period may affect the relevance of the
pooled historical cost estimate to current development conditions.

Additionally, our default development cost calculation does
not include a separate estimate of land acquisition costs.

Other development costs are not explicitly modeled unless
captured in the permit valuation or entered through the
adjustable soft-cost input.

These costs may include:

- Land acquisition.
- Demolition and site preparation.
- Environmental remediation.
- Architectural and engineering fees.
- Legal and professional fees.
- Construction financing and interest carry.
- Permanent financing costs.
- Lease-up costs and operating deficits.
- Construction contingencies.
- Developer overhead and compensation.
- Utility and infrastructure improvements.

Consequently, our modeled development cost may understate
the actual total cost of developing housing.

For illustration:

| Cost component | Simplified model | Illustrative comprehensive budget |
|---|---:|---:|
| Construction cost | \$150,000 | \$150,000 |
| Development fees | \$50,000 | \$50,000 |
| Land acquisition | \$0 | \$40,000 |
| Additional soft costs | \$0 | \$25,000 |
| Financing and contingencies | \$0 | \$15,000 |
| Total development cost | \$200,000 | \$280,000 |

The second column represents an illustrative development budget,
not an observed local cost estimate.

Using the benchmark required yield on cost of 7%, the minimum
monthly rent required under the two cost estimates would be:

| Metric | Simplified model | Illustrative comprehensive budget |
|---|---:|---:|
| Total development cost | \$200,000 | \$280,000 |
| Required yield on cost | 7.0% | 7.0% |
| Break-even monthly rent | Approximately \$1,889 | Approximately \$2,645 |

As this example demonstrates, excluding significant development
costs can materially reduce the estimated break-even rent and
potentially overstate the proportion of financially feasible
development opportunities.

The construction cost multiplier and additional soft-cost input
allow users to partially address this limitation through
sensitivity analysis.

However, these adjustments do not replace project-level
development budgets.

#### Rental income and achievable rents for new construction

We use existing ACS contract rents as a proxy for the rental
income that newly constructed housing units could generate.

However, existing contract rents are not necessarily equivalent
to the rents achievable by a newly constructed development.

The ACS rental distribution includes a broad range of existing
rental housing, including older properties, subsidized housing,
rent-restricted housing and recently constructed market-rate
housing.

We do not distinguish between these different segments of the
rental market.

In particular, the model does not control for:

- Building age and condition.
- Unit size and number of bedrooms.
- Building amenities and services.
- Property location and neighborhood characteristics.
- Proximity to employment, transportation and other amenities.
- Existing rent restrictions.
- Affordable housing subsidies.
- Length of existing tenant leases.
- Differences between contract rents and advertised market rents.
- Differences between newly signed and existing leases.

For example, the median contract rent across a county may be
\$1,500 per month, while a newly constructed apartment may
achieve a substantially different monthly rent because of its
location, quality, size or amenities.

Conversely, a newly constructed income-restricted housing
development may be unable to charge the market rents assumed
in our financial feasibility methodology.

Using existing contract rents could therefore either
underestimate or overestimate the rental income achievable
by new housing developments.

We use the entire observed rent distribution rather than the
median rent to partially address differences across the rental
market.

However, this does not establish which rents correspond to
particular construction costs or development opportunities.

The estimated feasible rent share should therefore be
interpreted as a measure of the portion of observed rental
prices that would support development under our cost and
return assumptions, rather than the actual proportion of
new rental developments that could achieve those rents.

#### Estimation of rental income distributions

We estimate the proportion of rents above a specified threshold
by interpolating within the published ACS rent brackets.

We assume that rents are uniformly distributed within each
bracket because the model does not observe individual rents.

For example, within the \$1,500 to \$2,000 interval, we
assume that rental prices are distributed evenly across the
\$500 range.

However, actual rents may be concentrated around particular
price points or toward the lower or upper end of the bracket.

This may affect the estimated proportion of rents meeting
the financial feasibility threshold.

We also assume an upper boundary of \$5,000 for the highest
published rent bracket of \$3,500 or more.

This does not accurately capture markets where some housing
units rent for more than \$5,000 per month.

When the estimated break-even rent falls within or above
the highest published rent bracket, the resulting feasible
rent share may be particularly sensitive to this assumption.

For example, under our interpolation methodology, no rental
units would pass a break-even threshold above the assumed
\$5,000 upper boundary.

In practice, some high-rent markets may contain units capable
of generating rents above that threshold.

More detailed rental data, including property-level rents
and new lease transactions, could improve the accuracy of
the estimated rent distribution.

#### Occupancy and operating expense assumptions

We use a stabilized occupancy rate of 95% and a uniform
operating expense ratio of 35% to estimate net operating
income.

These assumptions provide a consistent methodology for
comparing development feasibility across geographies.

However, occupancy rates and operating expenses vary across
markets, property types and individual developments.

The model does not separately estimate:

- Property taxes.
- Property and liability insurance.
- Utilities.
- Repairs and maintenance.
- Property management expenses.
- Staffing and security.
- Administrative expenses.
- Replacement reserves and capital expenditure requirements.

These expenses may represent substantially different
proportions of rental income depending on the location,
building type and operating model.

For example, consider a housing unit with a monthly rent
of \$1,800.

| Operating assumptions | Lower expenses | Benchmark | Higher expenses |
|---|---:|---:|---:|
| Monthly contract rent | \$1,800 | \$1,800 | \$1,800 |
| Stabilized occupancy | 95% | 95% | 95% |
| Operating expense ratio | 25% | 35% | 45% |
| Annual NOI | \$15,390 | \$13,338 | \$11,286 |
| Yield on cost at \$200,000 development cost | 7.70% | 6.67% | 5.64% |
| Meets required 7% yield on cost | Yes | No | No |

The same housing unit may therefore be financially feasible
under one operating expense assumption and infeasible under
another.

We also do not explicitly model the period required to achieve
stabilized occupancy after construction.

A newly completed development may experience initial vacancy,
leasing incentives and operating deficits before achieving
its long-term occupancy rate.

Our methodology evaluates stabilized financial feasibility
rather than the timing and cost of reaching stabilization.

Local operating statements, property-level financial data and
rental housing finance surveys could provide more detailed
operating cost estimates.

#### Required developer return and capital market conditions

We use an assumed market cap rate of 5.5% and a development
premium of 1.5 percentage points to calculate the required
yield on cost of 7%.

These assumptions are not independently estimated from observed
local property transactions or developer underwriting decisions.

Actual capitalization rates vary based on factors including:

- Geographic location and submarket.
- Property age and condition.
- Property quality and amenities.
- Expected rental income growth.
- Tenant demand and vacancy risk.
- Interest rates and capital market conditions.
- Regulatory and operating risks.
- Investor risk tolerance.

Similarly, developers may require different development
premiums depending on the complexity, duration and risk
of individual projects.

For example, consider a housing unit with an estimated total
development cost of \$200,000.

| Return assumption | Lower required return | Benchmark | Higher required return |
|---|---:|---:|---:|
| Market cap rate | 5.0% | 5.5% | 6.0% |
| Development premium | 1.0% | 1.5% | 2.0% |
| Required yield on cost | 6.0% | 7.0% | 8.0% |
| Break-even monthly rent | \$1,619 | \$1,889 | \$2,159 |

A development that is financially feasible at a required
yield on cost of 6% may not be feasible at a required
yield of 8%.

Our methodology allows users to adjust both the market cap
rate and development premium to assess this sensitivity.

However, we do not estimate geographically differentiated
developer return requirements in the benchmark implementation.

We also use yield on cost as a simplified, unlevered financial
screen rather than a comprehensive development underwriting
methodology.

The model does not explicitly calculate:

- Project-level discounted cash flows.
- Levered or unlevered internal rates of return.
- Equity multiples.
- Loan-to-cost or loan-to-value ratios.
- Debt-service coverage ratios.
- Construction loan interest rates.
- Permanent financing terms.
- Required investor equity contributions.
- Financing availability.
- Refinance or sale proceeds.
- Future rent growth.
- Exit capitalization rates.
- Construction and lease-up timelines.

A development could meet our required yield on cost while
still failing to secure sufficient debt or equity financing.

Passing the financial feasibility screen therefore does not
establish that a project would meet a developer's or investor's
complete underwriting requirements.

#### Development fee assumptions and policy implementation

Our benchmark scenario assumes an existing development fee
of \$50,000 per housing unit and a fee reduction of \$25,000
per housing unit.

We apply these assumptions consistently across geographies
to isolate the potential effect of a specified development
cost reduction.

However, the benchmark fee amount is not derived from a
comprehensive survey of actual local development fee schedules.

Development-related fees may vary substantially across
jurisdictions and projects.

They can include:

- Building permit fees.
- Planning and entitlement fees.
- Development impact fees.
- Transportation impact fees.
- Utility connection and capacity fees.
- School impact fees.
- Affordable housing linkage fees.
- Other jurisdiction-specific charges.

Some fees may be assessed per housing unit, while others
may be calculated based on building area, construction
valuation, project characteristics or infrastructure demand.

Our methodology assumes that the development fee reduction
translates directly into a per-unit reduction in total
development cost.

We do not verify:

- Whether a particular jurisdiction charges \$50,000 in
  development fees per unit.
- Whether the modeled fees are already included in the
  reported permit valuations or other cost inputs.
- Which specific fees could be reduced or waived.
- Which projects would qualify for the fee reduction.
- Whether the reduction would apply to all new housing
  developments or selected developments.
- Whether the jurisdiction has the legal authority to
  reduce the fees.
- Whether existing fee waivers or exemptions are already
  available.
- Whether the jurisdiction could sustain the associated
  reduction in public revenue.

We also do not estimate the fiscal implications of reducing
development fees.

Development-related fees may fund infrastructure and public
services required to accommodate new housing development.

Reducing these fees could create additional funding needs
for transportation, utilities, schools, parks or other
public infrastructure.

If alternative funding sources are not available, these
constraints could limit the amount of additional housing
that can be constructed.

Consequently, the scenario estimates the potential housing
production implications of a specified development cost
reduction, rather than the financial or legal feasibility
of implementing that policy in a particular jurisdiction.

#### Estimation of the rental development opportunity pool

Our methodology estimates the development opportunity pool
using projected baseline gross housing additions and the
existing renter share of occupied housing units.

This allows us to scale the estimated policy impact according
to the historical construction activity and rental housing
characteristics of each geography.

However, this approach does not directly identify potential
housing developments that are currently being considered,
proposed or prevented by financial constraints.

The opportunity pool is not derived from:

- Development applications.
- Planning and entitlement records.
- Proposed housing project inventories.
- Stalled or abandoned development proposals.
- Vacant or underutilized development sites.
- Developer construction pipelines.
- Parcels available for multifamily development.
- Existing zoning capacity.

We also use the existing renter share as a proxy for the
rental share of new construction.

These two proportions may differ considerably.

For example, consider a county with projected gross housing
additions of 10,000 units over five years.

| Rental housing assumption | Existing renter share | Illustrative future rental share |
|---|---:|---:|
| Share associated with rental housing | 30% | 60% |
| Estimated rental development opportunities | 3,000 | 6,000 |
| Increase in feasible rent share | 10 percentage points | 10 percentage points |
| Estimated additional housing units | 300 | 600 |

In this example, using the existing renter share would
underestimate the opportunity pool if future construction
were more heavily concentrated in rental housing.

The reverse could occur in markets where new construction
is primarily owner-occupied housing despite a substantial
existing rental housing stock.

The methodology also relies on the baseline model's gross
housing production estimate.

Any errors in estimating baseline construction activity
will affect the size of the development opportunity pool
and, consequently, the estimated policy impact.

In addition, geographies with little or no projected baseline
construction activity will have a small or zero opportunity
pool.

This may understate the effect of fee reductions in markets
where high development costs have historically prevented
construction altogether, but where reducing those costs
could unlock new development activity.

The adjustable opportunity multiplier allows users to explore
larger or smaller development opportunity pools, but it
does not independently identify latent development demand.

Actual development proposal data and local construction
pipelines would provide a more direct basis for estimating
the number of potential development opportunities.

#### Translating financial feasibility into completed housing units

Our methodology uses the increase in the feasible rent share
to estimate the proportion of the development opportunity
pool that could translate into additional housing production.

However, the observed rent distribution is a distribution
of existing rental housing prices, not a distribution of
proposed development projects.

We assume that changes in the proportion of observed rents
meeting the financial threshold can be used as a proxy for
changes in the proportion of development opportunities that
are financially feasible.

This relationship has not been empirically calibrated using
observed developer responses to development fee reductions.

For example, if a geography has 4,000 modeled development
opportunities and the feasible rent share increases by
10 percentage points, our methodology estimates 400
additional completed housing units.

However, the actual number of completed units depends on
whether developers can and choose to pursue those newly
feasible opportunities.

| Illustrative share of newly feasible opportunities completed | Additional completed units |
|---|---:|
| 25% | 100 |
| 50% | 200 |
| 75% | 300 |
| 100% — model assumption | 400 |

The alternative completion percentages above are illustrative
and are not separately incorporated into the benchmark model.

Our current methodology assumes that each newly feasible
unit-equivalent opportunity results in one completed housing
unit within the five-year projection period.

This does not account for projects that are financially
feasible but do not proceed because of other constraints.

These constraints may include:

- Availability of developable land.
- Landowner willingness to sell.
- Existing zoning and density restrictions.
- Planning and entitlement requirements.
- Community opposition.
- Environmental review.
- Availability of construction debt and investor equity.
- Developer balance sheet constraints.
- Contractor and construction labor availability.
- Material shortages.
- Infrastructure capacity.
- Changes in market demand.
- Construction delays.
- Competing development opportunities.

We do not explicitly model the probability that a newly
feasible opportunity will receive financing, begin construction
or be completed within five years.

Consequently, the estimated increase in housing production
should be interpreted as a conditional development scenario
rather than a calibrated prediction of completed units.

A more refined methodology could incorporate a separate
development realization or completion factor, informed by
historical data on project proposals, construction starts,
completions and developer responses to policy changes.

#### Developer behavior and additionality

The model assumes that reducing development costs increases
housing production by making previously infeasible development
opportunities financially viable.

However, developers may respond to lower development fees
in several different ways.

For example, a developer receiving a fee reduction may:

- Proceed with a development that would otherwise have
  been financially infeasible.
- Increase the size or density of an existing development.
- Accelerate the timing of a planned development.
- Increase the expected profitability of a development
  that would have proceeded without the fee reduction.
- Increase the amount they are willing to pay for land.
- Allocate the cost savings toward construction quality,
  amenities or other project expenses.

Only some of these responses would result in additional
housing production.

A fee reduction may also be awarded to developments that
were already financially feasible before the intervention.

For these developments, the reduction may increase developer
returns without necessarily producing additional housing
units.

Our model attempts to isolate incremental production by using
only the difference between the feasible rent shares before
and after the policy intervention.

However, because we do not observe individual development
proposals or developer decisions, we cannot verify that the
estimated additional units would not otherwise have been
constructed.

We therefore do not establish a causal relationship between
the development fee reduction and the estimated increase
in housing production.

Empirical analysis of jurisdictions that have implemented
development fee reductions, including comparisons with
otherwise similar jurisdictions, would help establish more
reliable estimates of developer response and additionality.

#### Distribution of development cost savings

Our methodology assumes that reducing development fees
lowers the cost of developing housing.

However, we do not assume that these savings are necessarily
passed through to tenants in the form of lower rents.

For example, our Philadelphia County benchmark estimates
that the fee reduction lowers the minimum rent required
to support development from approximately \$1,880 to \$1,644
per month.

This does not mean that a developer who previously intended
to charge \$1,880 would subsequently reduce rent to \$1,644.

The developer may continue to charge the prevailing market
rent and retain the additional financial return.

Alternatively, some of the cost savings may be captured
by landowners through higher land prices.

We do not estimate how the financial benefits of the fee
reduction would be distributed among:

- Developers.
- Landowners.
- Investors.
- Lenders.
- Contractors.
- Tenants.
- Local governments.

We also do not model how increasing housing supply could
affect market rents, property values or future construction
costs.

Estimating these effects would require a more comprehensive
housing market model incorporating supply and demand
responses.

#### Interpretation of housing affordability and policy outcomes

Our model estimates the number of additional housing units
that could be constructed as a result of a specified
development cost reduction.

It does not directly estimate the number of affordable
housing units created.

Specifically, we do not establish:

- Whether completed housing units would be affordable to
  low- or middle-income households.
- Whether developers would charge rents below prevailing
  market rents.
- Whether completed housing units would be subject to
  income restrictions.
- Whether fee reductions would be conditional on providing
  affordable housing.
- Whether existing households would experience lower rents.
- Whether additional construction would reduce displacement
  or housing cost burdens.
- Whether the policy would address local housing needs
  across different income groups.
- Whether the benefits of the policy would exceed its
  fiscal costs to local government.

A reduction in the minimum financially feasible rent
indicates that development could theoretically occur at
a lower rental price while still meeting the assumed
developer return requirement.

However, the actual rental price of a completed housing
unit would depend on market conditions, regulatory
requirements and developer decisions.

Our methodology is therefore intended to provide a
transparent and geographically scalable framework for
estimating how development cost reductions could influence
financial feasibility and potential housing production.

It is not intended to replace project-level financial
underwriting, empirical policy evaluation, local development
pipeline analysis or housing affordability assessments.

## Data sources and cleaning steps

| Source and vintage | Access and terms | Preparation and limitations |
| --- | --- | --- |
| Census [ACS tables](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/), 2019–2023 | 2026-12-12 · Public domain | Join B25001, B25034 (including every year-built group), B25024 (every structure type), B25032, B25076–78, B25081, B25118 and B25056 by geographic code. Keep observed zeros. Suppressed cells and partial distributions remain missing. Small samples can be noisy. |
| Census [ACS labels](https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/documentation/Geos20235YR.txt), 2023 release | 2026-12-12 · Public domain | Match names to 11-digit tract and 10-digit subdivision codes. Names alone can repeat across counties. |
| Census [historical ACS](https://www2.census.gov/programs-surveys/acs/summary_file/2018/prototype/5YRData/), 2014–2018 | 2026-12-12 · Public domain | Link B25001 stock and B25034 recent builds by county. Survey conditions can differ between periods. |
| HUD [American Housing Survey, Components of Inventory Change](https://www.huduser.gov/portal/datasets/cinch/cinch15/National-Report.pdf), 2015–2017 | 2026-12-17 · Public domain | Regional permanent losses, homes added in other ways and 2015 stock, and loss rates by year built and type of building, typed into assumptions.json. HUD withdrew the 2017–2019 report for a coding error. |
| Census [population estimates](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv), Vintage 2025 | 2026-12-18 · Public domain | July 1 county population for 2020, 2023 and 2025. Pinned by checksum on first download. Estimates are revised each year. |
| [2020 Census rural counts](https://www2.census.gov/geo/docs/reference/ua/2020_UA_COUNTY.xlsx), Sept. 2023 update | 2026-12-12 · Public domain | Divide rural by total county population. A fixed 2020 classification can miss changes over time. |
| Census [Building Permits Survey](https://www2.census.gov/econ/bps/County/), 2021–2025 | 2026-12-12 · Public domain | Divide pooled valuations by authorized units for each county and building size. Permit values can differ from actual costs. |
| USDOT BTS [National Transit Map Stops](https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0), Sept. 23, 2026 | 2026-12-12 · [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) | Filter rail records, merge nearby platforms and count stations by county. Feeds may omit service. Counts cannot show frequency or walking access. |
| Census TIGERweb [counties](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/82) and [tracts](https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer/8), ACS 2023 | 2026-12-12 · Public domain | Assign stations to detailed polygons and exclude water from land area. Service across boundaries can be missed. |
| [U.S. Atlas](https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json) 3.0.1, 2017 boundaries | 2026-12-12 · [ISC](https://github.com/topojson/us-atlas/blob/master/LICENSE) | Decode generalized county and state outlines for display only. Retain © 2013–2019 Michael Bostock and the license notice. |
| [Team outputs](../public/pa.json) and local files, Dec. 2026 | 2026-12-12 · Source terms apply | Verify hashes and match all 67 counties. Local views inherit county costs and subdivisions inherit county transit coverage. Retain USDOT and map notices. |
| Optional [Census Data API](https://api.census.gov/data/2023/acs/acs5/examples.html), ACS 2019–2023 | Docs 2026-12-12 · [API terms](https://www.census.gov/data/developers/about/terms-of-service.html) | Query on demand by county or subdivision. Check missing codes. Results depend on live service and stay outside the benchmark. |

We use public aggregate statistics and station locations. Linking small groups to outside records can identify individuals. Avoid such links. [Data provenance](DATA_PROVENANCE.md) details the joins, missing values and source checks.


## Sensitivity notes

For each policy vary one setting at a time, holding others and the baseline fixed. Recalculate the statewide sum at each common setting. Include the current estimate and tested endpoints. For the fee calculation, also test interior settings where either rent threshold crosses a bracket boundary in any county. Between successive crossings the total is linear in the changing input or its reciprocal, so it cannot have a larger interior peak there. The tornado chart orders inputs by the absolute difference between endpoint results. An interior peak may extend beyond those endpoints.

- Losses at half to one and a half times the AHS rate move baseline growth from <!--pa:baseline.lossScale.low-->68,210<!--/pa--> to <!--pa:baseline.lossScale.high-->-6,639<!--/pa-->.
- ADU cost of $300 to $750 per square foot moves additions from 9,588 to 808. Increasing uptake from 2% to 3% alone puts ADUs above the default fee effect.
- Transit redevelopment of 0.5% to 2% moves additions from 5,296 to 21,185. Combining the lower rate with a quarter-mile radius gives 2,150, below the default fee effect.
- Moving permit valuations from 75% to 125% gives <!--pa:fees.hardScale.low-->4,088<!--/pa--> to <!--pa:fees.hardScale.high-->1,261<!--/pa--> extra homes. Scaling the assumed proposal pool from 0.5 to 1.5 times its starting value gives <!--pa:fees.rentalPoolScale.low-->1,266<!--/pa--> to <!--pa:fees.rentalPoolScale.high-->3,798<!--/pa-->.

Thirty-six counties use their multifamily proxy. Thirty use all building types. Cameron has no authorized units in the annual files and uses the $139,252 statewide proxy. Zero permits recorded cannot establish zero construction. The 31 fallback counties represent 10,019 of 151,882 authorized units. In Carbon County, 17 multifamily units imply $149,348 each, below the sample minimum. Its all-type proxy is $281,100. Switching to the small sample changes the county fee effect from zero to about half a unit. The [policy comparison](POLICY_SCENARIO_COMPARISON.md) shows the statewide effect of such substitutions.

## Historical check and known limitations

Apply the same baseline rule to the 2014–18 ACS using homes built since 2014 and 2.5 exposure years. Compare with the change in total housing units between the 2014–18 and 2019–23 ACS periods. The earlier stock was 5,673,599 homes and the recent-build count was 46,795. The model predicted <!--pa:hist.predicted-->20,115<!--/pa--> net additions, using the AHS loss rate for Pennsylvania's homes. The later stock estimate was <!--pa:hist.actual-->106,064<!--/pa--> higher, a shortfall of <!--pa:hist.shortfall-->85,949<!--/pa--> homes or <!--pa:hist.points-->1.51<!--/pa--> percentage points of starting stock. The check covers the building pace and loss rate. It cannot test the population step, because the snapshot has no population estimates for the 2014–18 period.

Each county has equal weight in the following comparison. A county is rural when at least half its population was rural in 2020. Error is predicted minus observed growth in percentage points. Mean absolute error ignores the sign. The no-change comparison always predicts zero growth.

| Group | Counties | Mean signed error | Mean absolute error | No-change absolute error |
| --- | --- | --- | --- | --- |
| Urban | <!--pa:hist.urban.n-->32<!--/pa--> | <!--pa:hist.urban.signed-->−0.82<!--/pa--> | <!--pa:hist.urban.abs-->2.36<!--/pa--> | <!--pa:hist.urban.flat-->2.83<!--/pa--> |
| Rural | <!--pa:hist.rural.n-->35<!--/pa--> | <!--pa:hist.rural.signed-->+4.32<!--/pa--> | <!--pa:hist.rural.abs-->4.60<!--/pa--> | <!--pa:hist.rural.flat-->4.69<!--/pa--> |

The model beats no change in a group when its mean absolute error is below the no-change error. Equal county weights give small counties more influence than in statewide housing totals. This single comparison tests a historical baseline. It cannot validate a policy response. We apply no correction fitted to these errors.

The ranges omit correlated market shocks, survey margins of error, changes in land price, construction labor constraints and displaced investment. A different station definition, stronger cost evidence or a different estimate of already-permitted development could change the ranking.

## Intended users and appropriate uses

State policy staff, local planners and community advocates can compare the assumptions, identify where local evidence is thin and prioritize follow-up studies. Before proposing a program, verify current zoning near Philadelphia stations, collect local ADU bids and test the fee calculation against actual proposals. The estimates are unsuitable for parcel approvals, individual lending, fiscal commitments, affordability claims or promises of future production.
