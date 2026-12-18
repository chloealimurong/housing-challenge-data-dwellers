# Model & Assumptions Overview

**In one sentence:** the tool estimates how many homes a place will gain in five years if nothing changes, then how many more it might gain under one of three housing policies.

Every number is one of two kinds, and the tool labels them on screen:

- **From data** (yellow): calculated from public data for the place you picked.
- **You set** (blue): an assumption. We chose a starting value, and you can change it in step 5.

# Purpose and Scope

**Question:** how many net new homes could a state, county or city gain in five years, and how much could one policy change that?

**For:** state and local policymakers, planners and housing advocates.

**Where:** any US state, county, or city/town (Census county subdivision). The map also shows census tracts.

**Scenarios:**

| Scenario | What changes |
| --- | --- |
| Baseline | Nothing. Building and losses continue at their recent pace. |
| ADUs | Owners with a suitable lot, enough home equity and enough income can add a small second home. |
| Transit-oriented density | Single-family lots near transit stops may hold extra homes. |
| 50% fee cut | Developer fees fall, so more projects make financial sense. |

**Out of scope:** rents and prices, who lives in the new homes, individual parcels, combined policies, and years beyond five.

# Data Sources and Cleaning Steps

## Where each number comes from

| What you see | Source | Table or series | How it gets into the tool |
| --- | --- | --- | --- |
| Homes today | [American Community Survey (ACS)](https://www.census.gov/programs-surveys/acs), 2019–2023 | B25001 | Live, Census API |
| Permit value ÷ true cost | Census permits and [construction spending](https://www.census.gov/construction/c30/pdf/pr202608.pdf), 2025 | Explained under Core Assumptions | Typed into `main.js` |
| Homes built each year | ACS 2019–2023 | B25034, homes built 2020 or later | Live, Census API |
| Home age and type (for local loss risk) | ACS 2019–2023 | B25034, B25024 | Live, Census API |
| Homes lost, by region, age and type | [American Housing Survey (AHS), Components of Inventory Change 2015–2017](https://www.huduser.gov/PORTAL/datasets/cinch/cinch15/National-Report.pdf), HUD | Forward- and Backward-Looking Table A | Typed into `main.js` (`AHS`, `AGE_LOSS`, `TYPE_LOSS`) |
| Homes completed, by region | [FRED](https://fred.stlouisfed.org/) | COMPUNETNSA, COMPUMWTNSA, COMPUSTNSA, COMPUWTNSA | `data/fred.json`, made by `R/fred.R` |
| Construction price changes | FRED | [WPUIP231120](https://fred.stlouisfed.org/series/WPUIP231120), inputs to multifamily construction | `data/fred.json`, made by `R/fred.R` |
| Construction cost per home | [Building Permits Survey (BPS)](https://www.census.gov/construction/bps/), Census, 2021–2025 combined | Permit value ÷ homes permitted, buildings with 5 or more homes | `data/bps_hard_cost.json` |
| Transit stops | [National Transit Map Stops](https://geodata.bts.gov/datasets/national-transit-map-stops/explore), US DOT | All stops in the state | Live, map service |
| Home values, mortgages, owner incomes | ACS 2019–2023 | B25076–B25078, B25081, B25118, B25032 | Live, Census API |
| Rents | ACS 2019–2023 | B25056 | Live, Census API |
| Rural or urban county | 2020 Decennial Census | P2 | Live, Census API |
| Map shapes | Census, through us-atlas (counties) and TIGERweb (tracts) | – | Live |

FRED is a saved file because browsers can't call it directly. Run `Rscript R/fred.R` to refresh it.

Full provenance and licensing: [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

## Cleaning steps

- **Missing ACS values:** the Census marks these with negative codes. We treat them as missing, not as numbers.
- **"Built 2020 or later" is not one year.** The ACS blends five survey years, so this group covers 1.6 years of building on average. We divide by 1.6 to get a yearly pace.
- **AHS year-built labels:** two rows in the HUD table repeat a label. We read them in order as the 1940s and 1920s. The rows add up to the national total.
- **Construction costs** are put in 2023 dollars to match ACS rents. The permits cover 2021–2025, and their average FRED price level (148.0) is almost the same as 2023 (147.9), so no change is needed now.
- **County permit values are not used.** Some of them are house costs, because the county had no apartment permits. We use the state average instead.
- **Counties with changed boundaries** (including all of Connecticut) are left out of the accuracy check.

# Core Assumptions and Their Rationale

## Homes lost

| Assumption | Value | Rationale | Source |
| --- | --- | --- | --- |
| Yearly loss rate | Northeast 0.26%, Midwest 0.19%, South 0.18%, West 0.11% | Losses differ by region | AHS 2015–2017 |
| Losses are net | Permanent losses minus older homes that rejoined the stock | A mobile home that moves, or a house split in two, is counted as lost in one row and added in another. Using losses alone would count too many. | AHS 2015–2017 |
| Local risk | Raises or lowers the regional rate | Older homes, apartments and mobile homes are lost more often (table below) | AHS rates, ACS home mix |

Permanent losses per year by kind of home, before subtracting homes added back:

| Built | Lost per year | | Type | Lost per year |
| --- | --- | --- | --- | --- |
| 2010 or later | 0.27% | | Detached house | 0.24% |
| 2000s | 0.28% | | Attached house | 0.33% |
| 1990s | 0.23% | | Apartment (2+ homes) | 0.47% |
| 1980s | 0.27% | | Mobile home, other | 1.28% |
| 1970s | 0.34% | | | |
| 1960s | 0.40% | | | |
| 1950s | 0.23% | | | |
| 1940s | 0.57% | | | |
| Before 1940 | 0.73% | | | |

"Risk" here means the age and type of homes. It does not include floods, fires or storms.

## Policy scenarios

You can change these in step 5, except the loan terms marked "fixed". **Sourced** means the value matches a published figure. **Checked** means we chose it and compared it with one. **Judgment** means we found no source.

| Assumption | Value | Status | What the evidence says |
| --- | --- | --- | --- |
| ADU size | 600 sq ft | Sourced | New California ADUs average 615 sq ft ([UC Berkeley, 2021](https://www.urbandisplacement.org/wp-content/uploads/2021/09/Implementing-the-Backyard-Revolution.pdf)) |
| ADU cost | $600 per sq ft | Checked: high | The California median was $250 in 2021 ([UC Berkeley](https://ternercenter.berkeley.edu/blog/cci-adu-survey)). A 2020 [Terner Center brief](https://ternercenter.berkeley.edu/wp-content/uploads/2020/08/Reaching_Californias_ADU_Potential_2020.pdf) uses $800 in one example. A lower cost means more ADUs. |
| ADU loan rate | 7.5% | Sourced | Average home equity line: 7.49% in June 2026 ([Experian](https://experian.com/blogs/ask-experian/heloc-rates)) |
| Payment limit (fixed) | 45% of income | Sourced | Fannie Mae's top limit for manually reviewed loans ([Selling Guide B3-6-02](https://selling-guide.fanniemae.com/sel/b3-6-02/debt-income-ratios)) |
| Mortgage already owed (fixed) | 50% of value, for owners with a mortgage | Checked | Works out to about 30% of all home value. Owners' equity was about 71% in 2023, so about 29% was owed ([FRED, HOEREPHRE](https://fred.stlouisfed.org/data/HOEREPHRE)). |
| Loan terms (fixed) | 90% of cost, 20 years, up to 85% of home value | Judgment | – |
| Able owners who build | 2% in 5 years | Judgment | To check a result: large US cities with permissive ADU rules issued 81 permits per 100,000 residents in 2025, or 26 outside California ([Pew, 2026](https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply)) |
| Lots that fit an ADU | 50% detached, 10% attached | Judgment | – |
| Distance from transit | 0.5 mile | Sourced for rail | US DOT uses a half mile for rail and a quarter mile for bus rapid transit ([FHWA](https://www.fhwa.dot.gov/ipd/value_capture/vcsp/business_economic_case_primer/appendix_b.aspx)). Ours is generous for ordinary bus stops. |
| Extra homes per lot | 2 | Checked | Three homes per lot, the minimum Auckland allowed on most of its single-house lots ([study](https://pmc.ncbi.nlm.nih.gov/articles/PMC12345887)) |
| Lots redeveloped | 1% in 5 years | Checked: cautious | With 2 extra homes per lot, this adds about 0.4% a year near transit. Seattle's rezoned areas grew about 2.5% a year, and other cases 1% to 2.5% ([UCLA Lewis Center](https://www.lewis.ucla.edu/2025/07/30/95-low-rise-multifamily-with-tobias-peter)). |
| Fee cut | $4,000 per home | Sourced | Half of the $8,034 average apartment impact fee in a 2019 survey of 270 places ([report](https://cayimby.org/wp-content/uploads/2024/06/TheImpactofFees-Report-v3.pdf)). Replace it with your local fee: California's average is $21,703. |
| Permit value ÷ true construction cost | 74% | Calculated | See below |
| Land, fees and other costs | $50,000 per home | Checked | About 20% of total cost. Land alone is usually 10% to 20% ([Brookings](https://www.brookings.edu/articles/making-apartments-more-affordable-starts-with-understanding-the-costs-of-building-them/)). |
| Market cap rate | 5.5% | Checked | US apartment average was 5.8% in early 2026 ([CBRE](https://mktgdocs.cbre.com/2299/705187f2-274b-4e93-b8ed-fd21ccc6cfc4-894136610/Q1_2026_U.S._Multifamily_Figur.pdf)) |
| Extra return developers need | 1.5 points | Sourced | Developers usually aim for 1.5 to 2 points ([MMCG](https://www.mmcginvest.com/post/from-pro-forma-to-value-converting-development-cash-flows-into-a-defensible-feasibility-study), an industry source) |
| Homes occupied | 95% | Sourced | US apartment vacancy was 4.8% in early 2026 (CBRE, above) |
| Operating cost | 35% of rent | Checked | With 95% occupancy this leaves 62% of rent as income. The industry average was 60% in 2021 ([NAA](https://www.naahq.org/sites/default/files/2022-10/2021%20Income_Expense%20IQ%20Executive%20Summary.pdf)). |

**Why 74%?** Permits understate what buildings cost. In 2025, permits for buildings with 2 or more homes were worth [$86.5 billion](https://www2.census.gov/econ/bps/State/st2025a.txt). Spending on new apartment construction ran at about $116 billion a year ([Census](https://www.census.gov/construction/c30/pdf/pr202608.pdf), January to August 2025, scaled to 12 months). 86.5 ÷ 116.3 = 74%. The spending figure includes design, overhead and interest but not land, so those costs are left out of "land, fees and other costs". This is one national ratio; local permits may differ.

The policy options in step 4 (a $25k grant, pre-approved plans and so on) change these values by placeholder amounts. The tool shows the new value under the box.

# Methodological Approach

```
Pick a place ──> load its data ──> BASELINE = (built per year − lost per year) × 5
                                        │
Pick a policy ──> step 5 values ──> + homes the policy adds ──> net new homes, with a range
```

**1. Homes lost per year**

```
lost = homes today × regional loss rate × local risk
local risk = (risk score of homes here) ÷ (risk score of the region's homes)
risk score = (average loss rate for homes of these ages ÷ US rate)
           × (average loss rate for homes of these types ÷ US rate)
```

A local risk of 1.2 means the homes here are 20% more likely to be lost than the region's.

Step 5 offers two other ways to count losses:

- **Per home completed:** homes built here × the region's homes lost per home completed (AHS losses ÷ FRED completions).
- **My own rate:** you type it.

| Region | Permanently lost, 2 yrs | Added back | Completed, 2 yrs | Net loss per year | Net loss per home completed |
| --- | --- | --- | --- | --- | --- |
| Northeast | 207,600 | 84,400 | 205,000 | 0.26% | 0.60 |
| Midwest | 201,200 | 90,200 | 331,300 | 0.19% | 0.34 |
| South | 447,000 | 256,800 | 1,088,500 | 0.18% | 0.17 |
| West | 135,200 | 71,600 | 508,700 | 0.11% | 0.13 |

Completions are July 2015 to June 2017, close to the time between the two surveys.

**2. ADUs**

```
homes added = lots that fit an ADU
            × share of homes worth enough to borrow against
            × share of owners who earn enough to repay
            × share of able owners who build
```

**3. Transit-oriented density**

```
homes added = single-family homes × share of land near a stop
            × extra homes per lot × share of lots redeveloped
share of land near a stop = 1 − e^(−stops × buffer area ÷ land area)
```

The second formula keeps overlapping buffers from being counted twice. It assumes stops are scattered at random.

**4. Fee cut**

```
construction cost = permit value per home × FRED price change ÷ (permit value ÷ true cost)
total cost        = construction cost + land, fees and other costs − fee cut
rent needed       = total cost × required return ÷ (12 × occupancy × (1 − operating cost))
homes added       = baseline construction × (share of rents high enough with the cut
                                             ÷ share high enough without it − 1)
```

# Limitations and Known Edge Cases

- **The policy scenarios are not validated.** Only the baseline is checked against real results (2014–2018 prediction against the 2019–2023 count).
- **The ADU scenario may be too high.** The 45% income limit counts only the ADU loan. Lenders also count the owner's current mortgage and other debts. Expected rent from the ADU, which would help an owner qualify, is not counted either.
- **The fee scenario may be too high.** It tests apartment costs and rents, then applies the effect to all new homes, including houses.
- **Loss rates are regional and from 2015–2017.** They cannot show a local demolition program, a disaster or recent change.
- **The two ways of counting losses can disagree widely, mostly in the Northeast.** Losses there were 60% of completions, so fast-growing places look much worse under the per-completion method.
- **Local risk overlaps.** Age and type are multiplied as if unrelated. Places with many mobile homes may show too much loss, because part of that loss is homes being moved.
- **Construction cost is a state average.** It misses differences between cities and rural areas in the same state.
- **The permit correction (74%) is one national number from one year.**
- **Bus stops get the same half-mile buffer as rail,** which is generous.
- **The fee model can behave oddly in weak markets.** Where few rents are high enough today, a small cut produces a large percentage jump. Read a large fee result in a low-rent area as a warning, not a forecast.
- **All transit stops count the same,** whether a train comes every five minutes or a bus comes twice a day.
- **City results borrow the county's transit coverage.**
- **Small places and tracts have wide survey error.** The tool does not show those margins.
- **Connecticut** counties appear gray because the Census changed them.
- **Scenarios can't be added together.** The same lot could be counted twice.

# Sensitivity Notes

**What moves the result most?** is a live table in the tool. It moves homes built, homes lost and each assumption 25% down and up, one at a time, and puts the largest effect first. Below that, it shows the result if homes lost are counted another way.

What always holds:

| Change | Effect |
| --- | --- |
| Double the share of able owners who build | ADU homes double |
| Double the lots redeveloped, or the extra homes per lot | Transit homes double |
| Lower ADU cost or size | ADU homes rise, more where incomes and values are modest |
| Widen the distance from stops | Transit homes rise, but less where stops are already close together |
| Switch to losses per home completed | Northeast results usually fall; the gap is smaller elsewhere |
| Use an old permit year | Construction cost rises. A 2019 cost goes up 33% to reach 2023 dollars. |

Ranges on the cards: ADU and transit halve and double the uptake or redevelopment share. The fee cut moves the cap rate by 0.5 points. The baseline has no range, so use the accuracy check to judge it.

| Scenario and place | Assumption | 25% lower | 25% higher |
| --- | --- | --- | --- |
| Baseline, Pennsylvania (35,165 homes) | Homes built per year | 8,756 | 61,573 |
| Baseline, Pennsylvania (35,165 homes) | Homes lost per year | 52,782 | 17,548 |

Counting losses per home completed instead gives 42,151 homes (+6,986).

Net growth is the gap between about 105,600 homes built and 70,500 lost over
five years. A 25% change in construction moves the result by about 75%, so
read the baseline as a range.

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