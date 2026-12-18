# Policy Scenario Comparison

**Pennsylvania • Five-year change in housing stock • Data Dwellers**

**Start by checking the opportunity near Philadelphia’s rail stations.** Transit density has the largest modeled gain, and Philadelphia County accounts for 77% of it. The ranking changes if the walkable area and the pace of redevelopment are both smaller than assumed. A statewide decision depends heavily on what builders could actually deliver in one county.

## Scenarios addressed

The baseline extends recent construction under current rules and subtracts losses. Each reform changes one policy relative to this same baseline. We count homes added to the stock over five years. The scenarios can affect the same sites, so adding the three estimates would risk double counting.

## Ranking of results

| Scenario | Additional homes over baseline | Total net change | Confidence in the size of the effect |
| --- | --- | --- | --- |
| 1. More density near major transit | <!--pa:tod.delta-->+10,593<!--/pa--> · range <!--pa:tod.deltaLow-->4,300<!--/pa-->–<!--pa:tod.deltaHigh-->21,185<!--/pa--> | <!--pa:tod.net-->+41,378<!--/pa--> | Low. Actual lot proximity and redevelopment are uncertain. |
| 2. Halve development fees | <!--pa:fees.delta-->+2,532<!--/pa--> · range <!--pa:fees.deltaLow-->973<!--/pa-->–<!--pa:fees.deltaHigh-->4,088<!--/pa--> | <!--pa:fees.net-->+33,318<!--/pa--> | Low. Existing rents and permit valuations stand in for new projects. |
| 3. Accessory dwelling units (ADUs) | <!--pa:adu.delta-->+1,790<!--/pa--> · range <!--pa:adu.deltaLow-->378<!--/pa-->–<!--pa:adu.deltaHigh-->9,588<!--/pa--> | <!--pa:adu.net-->+32,576<!--/pa--> | Low. Build costs, lot space and participation are uncertain. |
| Current rules | Reference | <!--pa:baseline.net-->+30,786<!--/pa--> · range <!--pa:baseline.low-->-6,639<!--/pa--> to <!--pa:baseline.high-->68,210<!--/pa--> | Low. The historical check missed substantial growth. |

Each range changes one input at a time. A policy range holds the baseline fixed. A baseline range changes only the loss assumption. These are sensitivity tests. They assign no probability to any result. We round after summing counties, so displayed figures can differ by one home.

The transit total combines the full 67-county baseline with additional homes in the 54 counties where the source reports stops. They contain 96% of the state’s housing stock. We leave the other 13 counties’ transit effects unknown. A missing feed cannot establish the absence of service.

## What drives the differences

**Transit density.** Allow enough extra height or floor area to replace one home with three within half a mile of a rail, streetcar or metro station. The tool estimates about 530,000 nearby single-family homes. If 1% of those lots redevelop because of the change, two extra homes per lot yield the leading result. Philadelphia contributes about 8,138 homes. The model estimates proximity from station counts and land area. It cannot see where development rights are already in place.

**Development fees.** Cut total fees from $50,000 to $25,000 per unit. In Philadelphia, the monthly rent needed to cover the assumed return falls from $1,880 to $1,644. The share of existing cash rents clearing that threshold rises from 13.9% to 20.5%. Applied to a comparison pool of roughly 6,574 rental units, the difference implies about 435 extra homes in the county. Projects for sale, changes in land prices and rent reductions for tenants are outside this calculation.

**ADUs.** Permit one detached or semi-detached ADU of at least 600 square feet on a lot with an existing single-family home, with no added parking. The tool screens owner-occupied properties for space, equity and payment capacity. About 89,505 pass under the assumptions. Two additional builds per hundred screened owners produce about 1,790 homes. The screen excludes rental properties and omits existing debt payments.

## Which assumptions matter most

**Try three changes in the explorer.** With all other settings at their defaults, each of the first two changes alone leaves transit in first place. Applying both gives a different answer.

| What changes | Transit additions | Fee-cut additions | ADU additions | Largest gain |
| --- | --- | --- | --- | --- |
| Reduce the radius to a quarter mile | 4,300 | 2,532 | 1,790 | Transit |
| Return to half a mile and halve redevelopment to 0.5% | 5,296 | 2,532 | 1,790 | Transit |
| Combine the quarter mile and 0.5% | 2,150 | 2,532 | 1,790 | Fee cut |
| Keep both changes and raise ADU uptake to 3% | 2,150 | 2,532 | 2,685 | ADUs |

At the default construction cost, ADUs pass the default fee result when more than about 2.83% of screened owners build. Alternatively, lowering the assumed ADU construction cost from $600 to $300 per square foot raises the modeled ADU gain to 9,588. Local bids and evidence of owners’ borrowing capacity could narrow that wide range.

**Thin data change some local answers more than the statewide ranking.** Thirty-one counties need a substitute for the local multifamily permit valuation. They account for 6.6% of permitted units. Using statewide costs in place of all-building costs moves the fee estimate from 2,532 to 2,550. Using small multifamily samples where available gives 2,547. Increasing all valuations by 25% has a much larger effect, reducing the estimate to 1,261.

## What the tool cannot say

The model cannot establish a causal effect, predict rents or affordability, identify buildable parcels or rank public costs per home. In the historical check, the baseline underestimated statewide growth by about 69,210 homes. Its typical absolute error in rural counties exceeded the error from simply assuming no change. Treat small differences and rural estimates cautiously.

Before relying on the ranking, check the share of Philadelphia station-area lots that gain new rights, obtain local ADU bids, and compare proposed rental projects with the assumed fee and construction costs. See the [Model & Assumptions Overview](MODEL_AND_ASSUMPTIONS.md) for the equations, evidence and historical check.
