# Policy Scenario Comparison

**Place:** Pennsylvania. **Period:** five years, 2024 to 2028. **Assumptions:** the tool's starting values.

**The short answer:** allowing more homes near rail stops adds the most. ADUs come second and cutting development fees third. All three add few homes next to the 5.8 million Pennsylvania has now. The order can change, because it depends on a few numbers nobody knows well.

# Scenarios Addressed

| Scenario | What changes |
| --- | --- |
| Baseline | Nothing. Building keeps its recent pace, minus the homes lost each year. |
| Transit-Oriented Density | Single-family lots within half a mile of a rail, subway, light rail or trolley stop may add two homes. |
| Accessory Dwelling Units (ADUs) | Every lot with a single-family building may add one ADU. |
| Development Fee Reduction | Fees fall from $50,000 to $25,000 per home. |

We did not model Missing Middle or Parking Requirement Reduction.

# Ranking of Results

| Rank | Scenario | Homes added to the baseline, 5 years | Range | Total net new homes | Confidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Transit-Oriented Density | about 9,700 | 4,900 to 19,500 | about 40,400 | Low |
| 2 | Accessory Dwelling Units | about 2,000 | 1,000 to 3,900 | about 32,600 | Low |
| 3 | Development Fee Reduction | about 1,300 | 700 to 1,600 | about 31,900 | Low |
| – | Baseline | – | – | about 30,600 | Low |

**How to read the ranges.** The transit and ADU ranges halve and double the share of lots or owners that build. The fee range moves the market cap rate by half a point. They are tests, not margins of error.

**How these were worked out.** We ran the tool's own code on saved 2019–2023 ACS data and a saved copy of the rail stops. The baseline here is the recent building pace. The live tool also adjusts for population growth, so its totals will differ a little.

**Don't add the scenarios together.** The same lot could be counted twice.

# What Drives the Differences

**Transit** is first because it starts from the most lots. We estimate that about 490,000 of the state's 4.4 million single-family homes are near a major stop. If 1 in 100 of those lots is redeveloped with two extra homes, that is about 9,700 homes. About three in four would be in Philadelphia, so this is mostly a question about one city.

**ADUs** are limited by money. At $600 per square foot, a 600-square-foot ADU costs $360,000. Only about 7% of owners have both the home value and the income to borrow for it. We assume 2% of the owners who could build one do.

**Fees** are limited by rents. The monthly rent a new apartment needs falls from about $2,100 to $1,870. The share of rents that high rises from 6.6% to 10.5%. The 3.9-point rise is applied to the 31% of homes that are rented. The scenario leaves out homes for sale, so the full effect could be larger.

# Which Assumptions Matter Most

Each row changes only what it says.

| Change | Transit | ADUs | Fees | First place |
| --- | --- | --- | --- | --- |
| Starting values | 9,700 | 2,000 | 1,300 | Transit |
| Quarter mile instead of half a mile | 3,700 | 2,000 | 1,300 | Transit |
| 0.5% of lots redeveloped instead of 1% | 4,900 | 2,000 | 1,300 | Transit |
| **Both of the above** | **1,800** | **2,000** | **1,300** | **ADUs** |
| ADUs cost $300 per square foot instead of $600 | 9,700 | 9,500 | 1,300 | Transit, just barely |
| Building costs 25% more | 9,700 | 2,000 | 600 | Transit |

**The number to check first is ADU cost.** Halving it makes the ADU result almost five times larger, close to the transit result. Our $600 is high compared with the $250 median found in [California in 2021](https://ternercenter.berkeley.edu/blog/cci-adu-survey). Real prices from Pennsylvania builders would help most.

**The baseline moves more than any policy.** If building slows by a quarter, the state gets about 26,000 fewer homes, more than all three policies add at their starting values. Homes lost matter too: about 75,000 over five years, which is most of the 106,000 built.

# What the Tool Cannot Say

- **Whether a policy will cause these homes.** The policy scenarios have not been checked against places that tried them. Only the baseline is compared with real results.
- **What happens to rents or prices,** or who would live in the homes.
- **Where exactly homes would go.** It does not check zoning, setbacks or whether a lot near a station already allows more homes.
- **What each policy costs a government,** such as the fee income a city would give up.
- **What policies do together.**

Small differences mean little. The ADU and fee results are close enough that we would not choose between them on this evidence.

Formulas, sources and limits are in [Model & Assumptions](MODEL_AND_ASSUMPTIONS.md).