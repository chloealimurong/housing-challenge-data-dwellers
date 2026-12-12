# Which Pennsylvania county would you choose for a pilot?

Montgomery leads the model in total additional accessory dwelling units (ADUs). Chester leads relative to its housing stock. A policymaker seeking to add the most homes might start in Montgomery. A policymaker looking for the largest change in local supply might start in Chester. Their sensitivity ranges overlap, so both are worth investigating.

![Two ADU rankings beside the Pennsylvania county map, with Montgomery selected](county-rankings.png)

## Try the comparison

1. Run [the explorer](../README.md#run-from-a-clean-checkout). Select **County rankings** or add `#counties` to the local URL.
2. Choose **ADUs**. Montgomery has 348,696 existing homes and about 304 modeled additions above baseline over five years. That comes to 0.87 additions per 1,000 homes.
3. Switch the map to **Per 1,000** and pick Chester. Its 269 additions across 210,730 existing homes give 1.28 per 1,000. Compare the estimated ranges of 69–1,166 homes in Montgomery and 71–853 in Chester.
4. Choose **Adjust assumptions**. Try changing construction costs or uptake and check how the totals and ranks respond. Reset to restore the starting values.

| Five-year reform | Most additional homes | Highest additions per 1,000 homes | Counties with estimates |
| --- | --- | --- | ---: |
| ADUs | Montgomery · 304 | Chester · 1.28 | 67 |
| 50% development fee cut | Philadelphia · 435 | Chester · 1.33 | 67 |
| Higher density near transit | Philadelphia · 8,138 | Philadelphia · 11.00 | 54 |

## Read the results

Each policy is compared separately with current rules. Adding the reforms together may count a site twice. The model divides each county’s additional homes by all occupied and vacant housing units in the county from ACS 2019–23 (B25001), then multiplies by 1,000. Rankings use unrounded estimates. Ties share a rank. Varying one input at a time produces sensitivity ranges with no associated probability.

The teal map groups totals by the current distribution. The blue map uses the same rate thresholds across policies at 0.10, 0.25, 0.50 and 1.00 additions per 1,000 homes. Zero has its own color. Hatching marks missing data. Eight counties have qualifying rail stations and 46 have records with no qualifying stations. The 13 counties without transit records have no modeled transit gain or rank.

The separate rent comparison uses ACS 2019–23 monthly contract rent, table B25056. It divides the sum of cells 003–019 by the cash-rent total, excluding no-cash units. Statewide, 808,464 of 1,518,775 cash-paying rentals were below $1,000 per month. This price band cannot establish rent burden, subsidy status or a reform’s effect on rents. See the [source inventory](DATA_PROVENANCE.md) and [assumptions](MODEL_AND_ASSUMPTIONS.md).

## Reproduce the starting comparisons

After `make setup`, the included county snapshot is sufficient for these commands. They run from the project root and require no Census key. Choose unused destinations when repeating an export.

```sh
node scripts/committee.mjs
python3 scripts/county_comparisons.py output/Pennsylvania-County-Comparisons.csv
python3 scripts/county_comparisons.py --check
```

The first command writes a four-page PDF to `output/Pennsylvania-Committee-Brief.pdf`. The second writes 201 county and reform combinations. Filter to one reform and sort separately by `rank_additional` and `rank_per_1000`. The last command checks the CSV against the December 2026 reference digest without writing a file. For custom assumptions, use **Export report** in the app.

USC Lusk and Neighborhood Data for Social Change presented [two geographic rankings on slide 10](https://file.lacounty.gov/SDSInter/bos/supdocs/224266.pdf#page=10) at the December 10, 2026 [LACAHSA Investment Review Committee meeting](https://lacahsa.gov/agendas-and-documents/). That comparison inspired the layout. The calculations use the Data Dwellers Pennsylvania inputs and model.
