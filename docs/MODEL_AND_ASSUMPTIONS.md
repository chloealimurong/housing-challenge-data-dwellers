# Model & Assumptions Overview

**In one sentence:** the tool estimates how many homes a place will gain each year for five years as its population grows, then how many more it might gain under one of three housing policies.

Every number is one of two kinds, and the tool labels them on screen:

- **From data** (yellow): calculated from public data for the place you picked.
- **You set** (blue): an assumption. We chose a starting value, and you can change it in step 5.

# Purpose and Scope

**Question:** how many net new homes could a state, county or city gain each year from 2024 to 2028, and how much could one policy change that?

**For:** state and local policymakers, planners and housing advocates.

**Where:** any US state, county, or city/town (Census county subdivision). The map also shows census tracts. The tool opens on the whole state of Pennsylvania, and the place is always named above the results.

**Scenarios:**

| Scenario | What changes |
| --- | --- |
| Baseline | Nothing. Building follows population growth, minus the homes lost each year. |
| Accessory Dwelling Units (ADUs) | One ADU is allowed on lots with a single-family building. ADUs are at least 600 sq ft, with no extra parking required. |
| Transit-Oriented Density | Lots near major transit stops may hold more homes. |
| Development Fee Reduction | Development fees fall by half, from $50,000 to $25,000 per home. |

These names and definitions come from the challenge brief.

**Out of scope:** rents and prices, who lives in the new homes, combined policies, and years beyond five.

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

FRED is a saved file because browsers can't call it directly. Run `Rscript R/fred.R` to refresh it.

Full provenance and licensing: [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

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
| Share paid in cash | 20% | Our choice | The owner borrows the other 80%. Users can change it. |
| ADU loan rate | 7.49% | Data | Average home equity line, week of November 11, 2026 ([Bankrate, from FRED](https://fred.stlouisfed.org/series/BRMHELOC01)) |
| Years to repay | 20 | Sourced | Home equity lines are often repaid over 10 or 20 years after the borrowing period ends ([CFPB](https://www.consumerfinance.gov/ask-cfpb/what-is-a-heloc-en-107/)). We use the longer one. Users can change it. |
| Payment limit (fixed) | 45% of income | Sourced | Fannie Mae's top limit for manually reviewed loans ([Selling Guide B3-6-02](https://selling-guide.fanniemae.com/sel/b3-6-02/debt-income-ratios)) |
| Mortgage already owed (fixed) | 50% of value, for owners with a mortgage | Checked | Works out to about 30% of all home value. Owners' equity was about 71% in 2023, so about 29% was owed ([FRED, HOEREPHRE](https://fred.stlouisfed.org/data/HOEREPHRE)). |
| Borrowing limit (fixed) | All loans up to 85% of home value | Judgment | – |
| Able owners who build | 2% in 5 years | Judgment | To check a result: large US cities with permissive ADU rules issued 81 permits per 100,000 residents in 2025, or 26 outside California ([Pew, 2026](https://www.pew.org/research-and-analysis/reports/2026/10/accessory-dwelling-units-can-meaningfully-boost-housing-supply)) |
| Lots that fit an ADU | 50% detached, 10% attached | Judgment | – |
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

```
Pick a place ──> ACS population and homes today ──> homes built each year ─┐
                 AHS homes lost ÷ all homes ──────> homes lost each year ──┤
Pick a policy ─> step 5 values ─────────────────────> homes it adds ───────┴─> homes each year, 2024–2028
```

**1. Baseline, one year at a time**

```
people added this year = population at the start of the year × growth rate
new homes this year    = people added × (homes today ÷ people today)
homes lost this year   = homes at the start of the year × (AHS homes lost ÷ AHS all homes)
homes at year end      = homes at the start + new homes + homes from the policy − homes lost
percent change         = homes at year end ÷ homes at the start − 1
```

If population is shrinking, new homes are zero. If the older ACS has no number for a place, it uses its county's growth rate, or its state's.

**The accuracy check** starts from the 2014–2018 ACS. It measures each county's growth from 2009–2013 to 2014–2018, predicts the change in homes, and compares that with the 2019–2023 ACS. It uses nothing from the years it predicts.

The tool's percent change is **per year**. The five-year total is shown below it.

**2. ADUs**

```
homes added = lots that fit an ADU
            × share of homes worth enough to borrow against
            × share of owners who earn enough to repay
            × share of able owners who build
```

These are spread evenly over the five years.

```
amount borrowed   = cost of one ADU × (1 − share paid in cash) − any grant
monthly payment   = a level payment at the loan rate over the years to repay
income needed     = 12 × monthly payment ÷ 45%
home value needed = amount borrowed ÷ (85% − 50% × share of owners with a mortgage)
```

**Cost of one ADU.** We use the county's average permit value for a single-family home if the county permitted at least 100 of them in five years. Otherwise we use the state's. We also use the state's if a county's average is under $50,000, because that is too low to be real.

**Pennsylvania, step by step:** an ADU costs $300,611. The owner pays $60,122 in cash and borrows $240,489. At 7.49% over 20 years, that is $1,936 a month, so the owner needs an income of about $51,600 and a home worth about $431,800.


| Step | Homes |
| --- | --- |
| Owner-occupied single-family homes | 3,398,538 |
| With room for an ADU (50% of detached, 10% of attached) | 1,424,717 |
| Owners who have both the home value and the income (15.4%) | about 219,800 |
| Owners who build, at 2% | about 4,400 |

**Why only homes with an owner living there?** Our income and home value data describe homeowners. We check space and money before we apply the 2%, because being allowed or able to build an ADU does not mean an owner will. The 2% means ADUs built because of the policy, on top of the baseline, over all five years.

**Why multiply the home value and income shares?** The ACS gives totals for an area, not matched records for each owner, so we can't see who passes both tests. Multiplying treats the two as unrelated. An owner can have a valuable home and a low income, or the reverse. In reality the two probably rise together to some degree, so the true overlap could be different.

**The lot check (Philadelphia or your own file)** tests real lots one at a time. It does not change the result above it.

| Rule | A lot passes if |
| --- | --- |
| Our scenario | It has a single-family building and at least 600 sq ft of open land. Open land = lot size − (living area ÷ stories). If the house size is unknown, the lot must be 1,600 sq ft or more. |
| Philadelphia today | It is zoned RSA-5 or CMX-1, the building is detached or semi-detached, the lot is 1,600 sq ft or more, and the ADU is 800 sq ft or less ([L&I checklist](https://www.phila.gov/media/20220308130807/PZ_004_INF_Accessory-Dwelling-Unit-Checklist-rev-3.8.2022.pdf)) |

It then multiplies the lots that pass by the share of owners who live there, the share who can afford an ADU, and the share who build. Those shares are averages for the whole city. On the map, each lot is drawn as its building footprint, one ZIP code at a time. The footprints come from the city. A building goes with the lot at the same address, or the lot whose point falls inside it. A lot with no matching building is a dot. The footprints are for the map only. The test still uses living area ÷ stories.

**Uploaded lots** get the same kind of map anywhere in the US if the file has latitude and longitude. The buildings come from FEMA's USA Structures. Each lot gets the building its point falls in, or the closest one within 25 meters, so a match can be wrong where buildings are close together. The map does not change the test.

`examples/fake_lots_pittsburgh.csv` has 40 made-up lots for trying the upload. The lot sizes, addresses and zoning are invented and do not describe the real buildings under them.

**3. Transit-oriented density**

```
homes added = single-family homes × share of land near a stop
            × extra homes per lot × share of lots redeveloped
share of land near a stop = 1 − e^(−major stop places × buffer area ÷ land area)
```

**City examples.** The tool also runs this for the 10 largest cities in the state you pick, using stops and land inside each city's limits.

The second formula keeps overlapping buffers from being counted twice. It assumes stops are scattered at random.

**4. Development fee reduction**

```
hard costs   = BPS permit value per home × FRED price change
soft costs   = development fees ($50,000 today, $25,000 with the policy)
land         = 15% of total cost, the same before and after
rent needed  = (land + hard + soft) × required return ÷ (12 × occupancy × (1 − operating cost))
homes added  = new homes each year × share of homes that are rented
             × (share of rents high enough with the cut − share high enough without it)
```

**Why a difference and not a ratio?** Where almost no rents are high enough today, dividing by that small share turns a small change into a huge one. On Pennsylvania data the ratio gave about 63,000 extra homes, far more than the whole baseline. The difference gives about 1,100.

We apply it only to the rented share of new homes, because the test is about rents.

**Construction spending** = homes built × hard costs per home. The **spending index** sets the baseline in 2024 to 100. It moves with population growth and with the policy.

**County rankings** run the same steps on each county and sort the results, by number of homes or per 1,000 homes today. "Added by policy" is the five-year total before losses. Counties are worked out one at a time, so they may not add up exactly to the state result. Counties with missing data are left out, and ties share a rank.

**The national map** runs the same steps on each state and DC, with each state's own population growth, regional loss rate, permit values, rents and incomes. The baseline shows net new homes. A policy shows the homes it adds before losses. Numbers typed in step 5 apply to every state. For transit, it adds up each state's counties and counts rail stops only, because there are too many bus stops to load for the whole country.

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
- **Bus stops get the same half-mile buffer as rail** if you include them, which is generous.
- **The lot check is a first screen, not a permit decision.** It does not check overlays, historic status, setbacks or owner occupancy. Under today's rules, the city also requires the ADU to fit inside an existing building.
- **Averages can hide differences.** The tool runs the fee scenario once on the whole state. Running it on each county and adding them up gives a different total.
- **All major stops count the same,** however often trains run.
- **City results borrow the county's transit coverage** in the main result. The city examples use each city's own stops and land, so they can differ.
- **Small places and tracts have wide survey error.** The tool does not show those margins, so small gaps between ranked counties mean little.
- **Connecticut uses planning regions instead of counties.** The state's 8 counties were replaced by 9 planning regions in the 2022 ACS. The 2014–2018 ACS has no numbers for them, so each region uses the whole state's population growth, and the accuracy check can't run for Connecticut.
- **Scenarios can't be added together.** The same lot could be counted twice.

# Sensitivity Notes

**What moves the result most?** is a live table in the tool. It moves population growth, homes lost and each assumption 25% down and up, one at a time, and puts the largest effect first.

What always holds:

| Change | Effect |
| --- | --- |
| Faster population growth | More new homes, in direct proportion where population is growing |
| Double the share of able owners who build | ADU homes double |
| Double the lots redeveloped, or the extra homes per lot | Transit homes double |
| Lower ADU cost, a larger cash share, a lower rate or a longer loan | ADU homes rise, more where incomes and values are modest |
| Widen the distance from stops | Transit homes rise, but less where stops are already close together |
| Count bus stops too | Transit homes rise, most in places with no rail |

Ranges on the cards: ADU and transit halve and double the share built or redeveloped. The fee reduction moves the cap rate by 0.5 points. The baseline has no range, so use the accuracy check to judge it.

**Pennsylvania, homes added by each policy over five years.** The largest three policy assumptions for each:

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

These come from the tool's own code and saved 2019–2023 ACS data, a saved copy of the rail stops, and Pennsylvania's population in both ACS periods. The baseline in this run is 13,346 net new homes: 88,263 built minus 74,917 lost. If population grows 25% slower, the state loses about 8,700 homes instead. If it grows 25% faster, it gains about 35,500.

See [Policy Scenario Comparison](POLICY_SCENARIO_COMPARISON.md) for what could change the ranking.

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
