# Pennsylvania demo script

Follow the recorded path in the offline explorer, starting with default inputs. Captions supply the narration. Allow about seven seconds per step.

| Step | Action | Caption |
| --- | --- | --- |
| 1 | Open the Pennsylvania explorer. | Which reform could add the most homes in Pennsylvania over five years? And which assumptions could change the answer? |
| 2 | Select Baseline. | Under current rules, new construction minus estimated losses yields <!--pa:baseline.net-->+30,786<!--/pa--> net new homes. Varying losses gives a range of <!--pa:baseline.low-->-6,639<!--/pa--> to <!--pa:baseline.high-->68,210<!--/pa-->. |
| 3 | Switch to Above baseline. Select transit density. | Transit density leads with 10,593 additional homes. Halving development fees adds <!--pa:fees.delta-->+2,532<!--/pa-->. Accessory dwelling units add 1,790. Each reform stands alone. |
| 4 | Open the comparison guide. | The dots mark estimates. Each band varies one input while holding the others fixed. Policy ranges hold the baseline still. |
| 5 | Open the county table. | Philadelphia contributes 8,138 of the 10,593 modeled transit gains. That makes one county responsible for about 77% of the result. |
| 6 | Select Philadelphia County. | Explore 408 tracts while keeping Pennsylvania’s total in view. Hatching flags missing inputs. Local estimates cannot identify buildable parcels. |
| 7 | Return to all 67 counties. Inspect the transit calculation and expand the first sensitivity bar. | The model starts with 583 rail station locations. It assumes 1% of nearby housing lots redevelop over five years, adding two homes per lot. |
| 8 | Move the transit radius to a quarter mile. | Cut the radius from half a mile to a quarter mile. Transit falls to 4,300 additional homes and still ranks first. |
| 9 | Halve additional redevelopment to 0.5%. | Now lower redevelopment to half a percent as well. Combining the two changes takes the transit estimate down to 2,150 homes. |
| 10 | Select fee reduction. | The fee cut moves into first place at 2,532 homes. The fee calculation stayed the same. The transit assumptions changed. |
| 11 | Increase additional ADU uptake from 2% to 3%. | What if three in every hundred screened owners build an additional accessory dwelling? The estimated gain rises to 2,685 homes. |
| 12 | Compare the three revised gains. | ADUs now lead. Before backing a policy, check local borrowing capacity and the share of station-area lots that would gain new development rights. |
| 13 | Restore defaults and expand Financing one ADU. | At the benchmark size of 600 square feet, the model screens for space, equity and income. Only about 89,505 properties pass all three tests. |
| 14 | Choose the fee cut in Carbon County and inspect the calculation. | Carbon County has only 17 units in larger multifamily permits. Below the 20-unit minimum, the model uses local permits of all building types. |
| 15 | Change to Cameron County. | Cameron County has no local permits in this series. Here the model falls back to the statewide multifamily valuation and labels the substitution. |
| 16 | Open Data & methods. | Thirteen counties lack transit records. They keep their baseline, but we leave their extra transit homes unknown. A missing feed cannot establish zero service. |
| 17 | Open Baseline check. | We tested the baseline against a later Census survey. The model beat a no-growth comparison in urban counties. It did slightly worse in rural counties. |
| 18 | Open Export report. | Every report records the inputs, sources, policy ranges and county results. With a county open, the CSV also includes its tracts. |
| 19 | Download the report. | The Pennsylvania benchmark runs offline. Python and TypeScript share the same tests for the published examples. Anyone can inspect the assumptions. |
| 20 | Return to the comparison. | Start by checking Philadelphia station-area zoning. That is where better local evidence could most change the statewide decision. |
