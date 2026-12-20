# Disclosures

# AI-Assisted Code Generation

We used **Claude** (Anthropic) to help write and revise `main.js`, `index.html`, the R scripts, the automated tests and these documents, and to look for sources for the assumptions. Our team chose the scenarios, the methods and the starting values.

**OpenAI Codex** was used by one team member for a separate version of the tool. That version is not part of this one. Its idea of measuring the fee effect as a difference in shares, applied to rental homes only, was written again here in our own code.

Both companies' terms give the user the rights to the output ([Anthropic](https://www.anthropic.com/legal/consumer-terms), [OpenAI](https://openai.com/policies/terms-of-use/)). We are responsible for all code we submit.

# Pretrained Models, Weights, and Embeddings

None. The tool runs on plain formulas and does not call an AI model.

# External APIs and Hosted Services

All are free. Only the Census API needs a key, which is also free.

| Service | What it is for | Key | If it goes offline |
| --- | --- | --- | --- |
| [Census Data API](https://www.census.gov/data/developers.html) | Homes, population, rents, incomes, home values | [Free key](https://api.census.gov/data/key_signup.html) | The tool can't run |
| [National Transit Map](https://geodata.bts.gov/datasets/national-transit-map-stops/explore), US DOT | Transit stops | No | The transit scenario can't run |
| [TIGERweb](https://tigerweb.geo.census.gov/), Census | Census tract shapes | No | Tract maps don't load |
| [OpenDataPhilly](https://opendataphilly.org/), City of Philadelphia | The Philadelphia lot check and building footprints | No | The lot check doesn't run |
| [USA Structures](https://gis-fema.hub.arcgis.com/pages/usa-structures), FEMA | Buildings on the map of uploaded lots | No | Lots are shown as dots |
| [jsDelivr](https://www.jsdelivr.com/) | D3, TopoJSON and county shapes | No | The page doesn't work |
| [Google Fonts](https://fonts.google.com/) | The Mallanna font | No | A standard font is used |
| [GitHub Pages](https://pages.github.com/) | Hosts the live tool | No | Run it on your own computer instead |

This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

# Dependency Licenses

The page loads three libraries. None of them, or the packages they bring in, uses a copyleft license.

| Dependency | License | Runtime or dev-only | Notes |
| --- | --- | --- | --- |
| [D3](https://github.com/d3/d3) 7.9.2 | ISC | Runtime | OK. Includes small packages under ISC, BSD-3-Clause, MIT and the Unlicense |
| [topojson-client](https://github.com/topojson/topojson-client) 3.1.0 | ISC | Runtime | OK |
| [us-atlas](https://github.com/topojson/us-atlas) 3.0.1 | ISC | Runtime | OK. Map shapes |
| [Mallanna](https://fonts.google.com/specimen/Mallanna) font | SIL Open Font License 1.1 | Runtime | OK. Loaded from Google Fonts, not copied into this repository |
| [jsonlite](https://cran.r-project.org/package=jsonlite), [dplyr](https://cran.r-project.org/package=dplyr), [readr](https://cran.r-project.org/package=readr) | MIT | Only to refresh the saved data | OK |

`package.json` and `package-lock.json` list the libraries so that GitHub can track them. The tests use only Node itself.

# Generated or Copied Code

- The repository started from the [challenge starter template](https://github.com/theturnout/housing-challenge-starter-template) (Apache-2.0).
- The rules in the Philadelphia lot check come from the city's [ADU checklist](https://www.phila.gov/media/20220308130807/PZ_004_INF_Accessory-Dwelling-Unit-Checklist-rev-3.8.2022.pdf).
- The formula for the normal curve is a standard published approximation.

Attributions are in [NOTICE](../NOTICE).