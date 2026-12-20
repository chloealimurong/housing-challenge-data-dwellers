# Policy Scenario Comparison

**Place:** Pennsylvania. **Period:** five years, 2024 to 2028. **Assumptions:** the tool's starting values.

**The short answer:** allowing more homes near rail stops adds the most. ADUs come second and cutting development fees third. All three add few homes next to the 5.8 million Pennsylvania has now. Transit and ADUs can easily trade places, because both depend on a few numbers nobody knows well.

# Scenarios Addressed

| Scenario | What changes |
| --- | --- |
| Baseline | Nothing. New homes follow population growth, minus the homes lost each year. |
| Transit-Oriented Density | Single-family lots within half a mile of a rail, subway, light rail or trolley stop may add two homes. |
| Accessory Dwelling Units (ADUs) | Every lot with a single-family building may add one ADU. |
| Development Fee Reduction | Fees fall from $50,000 to $25,000 per home. |

We did not model Missing Middle or Parking Requirement Reduction.

# Ranking of Results

| Rank | Scenario | Homes added to the baseline, 5 years | Range | Total net new homes | Confidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Transit-Oriented Density | about 9,700 | 4,900 to 19,500 | about 23,100 | Low |
| 2 | Accessory Dwelling Units | about 4,400 | 2,200 to 8,700 | about 17,700 | Low |
| 3 | Development Fee Reduction | about 1,100 | 600 to 1,400 | about 14,400 | Low |
| – | Baseline | – | – | about 13,300 | Low |

**How to read the ranges.** The transit and ADU ranges halve and double the share of lots or owners that build. The fee range moves the market cap rate by half a point. They are tests, not margins of error.

**How these were worked out.** We ran the tool's own code on saved 2019–2023 ACS data and a saved copy of the rail stops. Growth compares Pennsylvania's population in the 2014–2018 and 2019–2023 ACS.

**Don't add the scenarios together.** The same lot could be counted twice.

# What Drives the Differences

**Transit** is first because it starts from the most lots. We estimate that about 490,000 of the state's 4.4 million single-family homes are near a major stop. If 1 in 100 of those lots is redeveloped with two extra homes, that is about 9,700 homes. About three in four would be in Philadelphia, so this is mostly a question about one city.

**ADUs** are limited by money. We use the average permit value of a single-family home, $300,611, as the cost of an ADU. After paying 20% in cash, only about 15% of owners have both the home value and the income to borrow the rest. We assume 2% of the owners who could build one do.

**Fees** are limited by rents. The monthly rent a new apartment needs falls from about $2,100 to $1,870. The share of rents that high rises from 6.6% to 10.5%. The 3.9-point rise is applied to the 31% of homes that are rented. The scenario leaves out homes for sale, so the full effect could be larger.

# Results by County

The tool ranks every county for each scenario, and "All counties (CSV)" downloads the full list. These are the top five in Pennsylvania at the starting values.

| Rank | Transit: homes added | ADUs: homes added |
| --- | --- | --- |
| 1 | Philadelphia, 7,505 | Bucks, 585 |
| 2 | Delaware, 1,313 | Chester, 528 |
| 3 | Allegheny, 457 | Montgomery, 516 |
| 4 | Montgomery, 384 | Allegheny, 337 |
| 5 | Bucks, 82 | Delaware, 205 |

- **Transit helps very few counties.** 59 of 67 get no homes, because they have no major stop.
- **ADUs are spread out.** Every county gets some. The most per 1,000 homes are in Chester (2.5) and Bucks (2.3), where home values and incomes are higher.
- **The counties don't add up exactly to the state.** Counties add up to about 4,200 ADUs and the state run gives about 4,400, because each county uses its own costs, values and incomes.
- **The fee cut adds nothing in counties that are losing people,** because the baseline has no new homes there.

# Which Assumptions Matter Most

Each row changes only what it says.

| Change | Transit | ADUs | Fees | First place |
| --- | --- | --- | --- | --- |
| Starting values | 9,700 | 4,400 | 1,100 | Transit |
| **Quarter mile instead of half a mile** | **3,700** | **4,400** | **1,100** | **ADUs** |
| 0.5% of lots redeveloped instead of 1% | 4,900 | 4,400 | 1,100 | Transit, just barely |
| **Both of the above** | **1,800** | **4,400** | **1,100** | **ADUs** |
| **An ADU costs $150,000 instead of $300,611** | **9,700** | **14,300** | **1,100** | **ADUs** |
| Apartments cost 25% more to build | 9,700 | 4,400 | 500 | Transit |

**The number to check first is ADU cost.** Halving it more than triples the ADU result and puts ADUs first. Our cost is probably high, because it is the cost of a whole house. A 600-square-foot ADU at the $250 median found in [California in 2021](https://ternercenter.berkeley.edu/blog/cci-adu-survey) would be $150,000. Real prices from Pennsylvania builders would help most.

**The baseline moves more than any policy.** If population grows 25% slower, the state gets about 22,000 fewer homes, more than all three policies add at their starting values. The baseline would then be a loss of about 8,700 homes. Homes lost matter too: about 75,000 over five years, which is most of the 88,000 built.

# What the Tool Cannot Say

- **Whether a policy will cause these homes.** The policy scenarios have not been checked against places that tried them. Only the baseline is compared with real results.
- **What happens to rents or prices,** or who would live in the homes.
- **Where exactly homes would go.** It does not check zoning, setbacks or whether a lot near a station already allows more homes.
- **What each policy costs a government,** such as the fee income a city would give up.
- **What policies do together.**

Small differences mean little. The fee cut is last in every test above, but we would not choose between transit and ADUs on this evidence.

Formulas, sources and limits are in [Model & Assumptions](MODEL_AND_ASSUMPTIONS.md).