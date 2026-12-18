# Where could Pennsylvania add homes?

**Data Dwellers | Finalist presentation guide**

Use the 11-slide **Data-Dwellers.pdf** and the Pennsylvania explorer. Allow 15 minutes for the presentation and live demonstration, then five minutes for questions.

**Opening question.** A state housing team can fund one local study before it drafts a bill. Should it investigate more homes near rail stations, lower development fees or accessory dwelling units?

**Answer.** Start near Philadelphia’s stations. One county accounts for about 77% of the estimated gain from transit density. A shorter reach and slower redevelopment together move the fee cut into first place. The most useful next step is checking what would actually change on those lots.

## Set up before presenting

- Open the deck and the explorer in adjacent windows. Keep the saved Pennsylvania snapshot available. The statewide comparison requires no account or API key.
- Choose **All 67 counties**. If **Custom assumptions** appears, use **Reset all assumptions**. Confirm the baseline reads **<!--pa:baseline.net-->+30,786<!--/pa-->** under **Net new homes**.
- Rehearse the two changes on slide 9. Reset afterward. Keep the [policy comparison](POLICY_SCENARIO_COMPARISON.md) open for exact values.
- Use the county list if selecting a small county on the map is awkward. If the live view fails, slide 3 shows the explorer and slide 9 preserves the experiment.

## Deck outline

| Slide | Point to make |
| --- | --- |
| 1. Where could Pennsylvania add homes? | State staff and local planners need to know which reform warrants closer study. Compare five-year changes in housing stock. |
| 2. Pennsylvania results | More density near rail leads at +10,593 homes above current rules. Halving fees adds 2,532. Accessory dwelling units (ADUs) add 1,790. |
| 3. Using the explorer | Compare policies, choose a county, inspect assumptions and export results. Switch to the live tool here. |
| 4. Current rules | Extend recent construction and subtract housing losses. Net growth accounts for homes leaving the stock as well as those added. |
| 5. Transit density | Let three homes replace one near major stations. Explain why Philadelphia contributes about 8,138 extra homes and why 13 counties remain unknown. |
| 6. Development fees | Cutting fees from $50,000 to $25,000 lowers the rent needed for an assumed return. In Philadelphia the threshold falls from $1,880 to $1,644 a month. |
| 7. Construction costs | Substituting different cost estimates in 31 counties barely changes the statewide result. Raising all permit values by 25% cuts the fee gain to 1,261. |
| 8. Accessory dwelling units | About 89,505 owners pass estimated space and financing requirements. If the reform prompts 2% to build, it adds 1,790 homes. |
| 9. Sensitivity test | Change the transit assumptions together, then raise owner participation. Each of the three policies can lead. |
| 10. Historical check | The baseline missed 69,210 homes. Its average absolute error in rural counties exceeded the error from assuming no growth. |
| 11. Policy decision | Check zoning, walking routes and actual redevelopment near Philadelphia stations before using the ranking to draft policy. |

## Fifteen-minute run of show

| Elapsed time | Action and talking point |
| --- | --- |
| 0:00–1:30 | **Slides 1–2.** Ask the opening question. Give the result immediately. Explain that the three reforms change different decisions about land, rental project costs and homeowner financing. |
| 1:30–3:00 | **Slide 3, then Explorer.** Select **Transit-oriented density**. Under **Net new homes**, show <!--pa:tod.net-->+41,378<!--/pa--> total net homes. Switch to **Above baseline** to isolate the 10,593 extra homes. Round only after summing the county estimates. |
| 3:00–4:15 | **Slide 4.** Explain why recent construction and estimated losses both matter. The 2019–23 survey pools interviews over several years. It captures about 1.6 years of construction since 2020 on average. |
| 4:15–6:15 | **Slide 5 and Explorer.** Choose **Philadelphia County**. Show its transit gain and the calculation under **Inside the model**. Return to **All 67 counties**. Half a mile approximates walking distance. The model estimates nearby lots from station counts and land area. |
| 6:15–8:15 | **Slides 6–8.** Walk through Philadelphia’s fee calculation and the statewide ADU calculation. Give one reason to question each estimate. Existing rents can differ from rents in new buildings. Owners may already have debts. |
| 8:15–11:30 | **Explorer and slide 9.** Run the experiment below. Pause after each change so judges can identify which policy now leads. Return to the defaults before moving on. |
| 11:30–13:00 | **Slide 10 and Baseline check.** Select **Rural** under **County errors**. Compare average absolute errors. This earlier period tests the baseline only. |
| 13:00–14:00 | **Data & methods, then Explorer.** Show where a reviewer can check the input sources. Open **Export report** and choose **Download CSV** to show how a planning team can retain the results. |
| 14:00–15:00 | **Slide 11.** Name the evidence to collect first. Ask which station-area lots would gain new building rights and how often comparable lots redevelop. Leave the slide visible for questions. |

### Live experiment

1. In **Explorer**, choose **All 67 counties**, **Above baseline** and **Transit-oriented density**. Open **Adjust assumptions** to show the half-mile radius and 1% additional redevelopment over five years. Choose **View results**.
2. Under **Inside the model**, expand **Can another policy take the lead?** Choose **Test ¼ mile and 0.5% redevelopment**. Transit falls to **2,150**. The fee cut stays at **2,532** and takes the lead. Either transit change alone leaves transit ahead.
3. Keep those changes. Return to the same section and choose **Set ADU uptake to 3%**. The ADU gain rises to **2,685**. The small lead illustrates why local participation evidence matters.
4. Use **Reset all assumptions** beside **Custom assumptions**. Confirm transit returns to **10,593**. These combined changes go beyond the one-input tests shown by the bands.

## Five minutes of questions

**What single number should a planner verify first?** At a quarter-mile radius, about six additional redevelopments per thousand nearby lots over five years would put transit just ahead of the fee cut. With the other inputs fixed, the crossover is 2,532.18 divided by 4,299.66 times 1%, or about 0.589%. This is a decision threshold derived from the model. The actual local redevelopment rate is unknown.

**Why don’t the Philadelphia tracts reproduce the county gain?** We apply the proximity formula once to the whole county. Individual tract runs use different densities and omit stations across tract boundaries. Some tracts also lack inputs. The tract map is useful for exploration. Sum the county estimates for a statewide result.

**Why these three reforms?** They let users compare land capacity, rental project feasibility and homeowner financing. The available sources measure different parts of each decision. We do not have parcel-level zoning or comparable local parking requirements.

**How can 54 counties support a statewide comparison?** All 67 contribute to the baseline. The 54 with reported transit stops contain 96% of homes. Eight have qualifying stations, 46 have other stops and 13 have no observed records. We leave the last group’s transit effects unknown.

**Why call rail a major stop?** Rail, metro and streetcar locations are consistently identifiable in the source. This definition misses frequent buses and may include infrequent rail. Actual walking routes and current land-use permissions remain unmeasured.

**Why does the statewide total sometimes differ by one home?** The baseline and the policy gain retain fractions until after addition. Rounding each displayed number separately can create a one-home difference.

**How much confidence should we put in these numbers?** The bands show what changes when we vary one assumption at a time. They carry no probability. The historical test found rural average absolute error of 4.86 percentage points versus 4.69 for no change. Treat small differences cautiously.

**What happens when permit data are sparse?** Carbon County has only 17 units in larger multifamily buildings, below the 20-unit threshold. The model uses all local building types there. Cameron County has no permitted units in the files, so the model uses the statewide value. Test alternatives under **Adjust assumptions** in the **Fee cut** tab.

**Can the reforms be combined? Will rents fall?** Summing the estimates could count the same sites twice. The model measures extra housing stock. It cannot establish causal effects, future rents, affordability or public cost per home.

**Can another analyst reproduce this?** The [data notes](DATA_PROVENANCE.md) document the inputs. The [model overview](MODEL_AND_ASSUMPTIONS.md) explains the equations. The [assumptions file](../assumptions.json) contains the settings and their sources. The [Makefile](../Makefile) provides setup, data rebuild, run and test commands.
