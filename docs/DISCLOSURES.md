# Disclosures

**Review status on December 12, 2026.** The local dependency inventory and attribution notices cover this build. Before submission, the Team Leader still needs to reconcile the final GitHub software bill of materials (SBOM), confirm each contributor’s earlier tool use and rights, and verify the public repository settings and alerts.

## AI-assisted code generation

The team used **OpenAI Codex**, including parallel agents, to review the original tool, check benchmark definitions, design the rewrite, and draft and revise the data pipeline, Python and TypeScript calculations, interface, tests, workflows and documentation. AI assistance also supported source research, arithmetic checks, test execution and preparation of presentation materials. The housing calculations run locally as explicit formulas.

OpenAI’s [Terms of Use](https://openai.com/policies/terms-of-use/) and [Services Agreement](https://openai.com/policies/services-agreement/) assign output rights to the user or customer to the extent permitted by law. The [Codex service terms](https://openai.com/policies/service-terms/) preserve possible third-party license obligations. The team proposes Apache-2.0 for its own contributions. Contributors remain responsible for verifying their applicable agreements, checking attribution, reviewing calculations and explaining the code. A starter configuration for a coding assistant does not establish that a contributor used that assistant. Earlier AI use across all contributors remains unconfirmed.

## Pretrained models, weights and embeddings

The application and data preparation require no pretrained model, weights, embeddings, inference endpoint or AI account. The [assumptions](../assumptions.json), formula implementations and [regression checks](REGRESSION.md) describe how the estimates are calculated.

## External APIs and hosted services

The Pennsylvania benchmark runs from local files without a key. The following services support data acquisition, optional exploration or development.

| Provider | Use and terms | Access and limitations |
| --- | --- | --- |
| U.S. Census Bureau | The [ACS, Building Permits Survey, 2020 Census and TIGERweb extracts](DATA_PROVENANCE.md) are public federal data. | Public bulk files and geometry queries during rebuild. Changes to published files can require a new snapshot. |
| [Census Bureau Data API](https://www.census.gov/data/developers/about/terms-of-service.html) | Optional 2019–2023 ACS lookup. The browser sends a user-provided key directly to the Census Bureau. | [Free key](https://api.census.gov/data/key_signup.html). Usage limits and service availability apply. The app keeps the key in memory and excludes it from reports. Other states combine live ACS with TIGERweb outlines, National Transit Map rail stops and the pinned national permit table. |
| USDOT Bureau of Transportation Statistics via [ArcGIS](https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0) | National Transit Map Stops, September 23, 2026. [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). Data Dwellers filtered, grouped and aggregated locations. | Public queries without a key. Changes to the service can prevent a fresh download of this vintage. Retain attribution and describe modifications. |
| [U.S. Atlas](https://github.com/topojson/us-atlas) via [jsDelivr](https://www.jsdelivr.com/terms) | Version 3.0.1 cartographic boundaries, [ISC](https://github.com/topojson/us-atlas/blob/master/LICENSE). Converted selected outlines to GeoJSON. | Public versioned download during preparation. Local files provide the display maps. Retain the included license. |
| [npm](https://docs.npmjs.com/policies/terms) and [PyPI](https://policies.python.org/pypi.org/Terms-of-Service/) | Install locked open-source packages. Playwright installs a separate [Chromium browser](https://www.chromium.org/chromium-projects/) for testing. | No paid API or account is needed to run the local tool. Browser and development tools are installed separately from the web application. |
| [GitHub](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) | Source hosting, Actions, Dependabot, [CodeQL](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-cli), dependency graph and potential Pages hosting. | Public repository tooling is available at no charge subject to provider terms. The CodeQL scanner has separate terms from its MIT action wrapper. A static host or local server can serve the built files. |

This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

## Dependency licenses

[The inventory](DEPENDENCIES.md) lists every locked npm and Python release, including development, test and optional platform packages, plus the pinned action repositories. [NOTICE](../NOTICE) includes attribution for browser libraries, icons, styles and map assets. Keep [LICENSE](../LICENSE) and NOTICE with distributed builds.

- The local check permits MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0 and the packaging library’s dual Apache-2.0 or BSD-2-Clause offer. On December 12 the online check matched package licenses and npm integrity hashes to registry metadata and checked workflow licenses at their pinned commits.
- [Lucide](https://lucide.dev/license) uses ISC and retains MIT notices for icons derived from Feather. Both notices accompany the app.
- **Development-tool exceptions to review.** The [Vite 7.3.8 distribution](https://cdn.jsdelivr.net/npm/vite@7.3.8/LICENSE.md) declares MIT and lists a bundled public-domain utility, `string-hash`, under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The [TypeScript 7.0.2 compiler notices](https://cdn.jsdelivr.net/npm/typescript@7.0.2/NOTICE.txt) include WHATWG specification material under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These materials reside inside separately installed development tools. The team does not distribute those tools with the web app, import the utility into the model or license its own code under a public-domain dedication. Review any such entry flagged in the final SBOM before submission.
- The local check covers declared package licenses. It cannot certify every embedded component, repository security setting or outstanding vulnerability. `make check` runs the npm advisory check and verifies the inventory. Run `uv run --frozen python -m dwellers.licenses --online` to repeat registry checks.

**GitHub SBOM pending.** Export SPDX JSON for the final public repository from Insights → Dependency graph → Export SBOM. Compare it to the [inventory](DEPENDENCIES.md), both lockfiles and the workflow pins. Resolve missing, unknown or incompatible licenses, document remaining exceptions and repeat after dependency changes. Keep the export with the submission record.

## Generated or adapted work

- The repository adapts [The Turnout’s challenge starter](https://github.com/theturnout/housing-challenge-starter-template) under [Apache-2.0](https://github.com/theturnout/housing-challenge-starter-template/blob/main/LICENSE). The team replaced the sample commands, workflows, placeholder documents and configuration.
- The [Data Dwellers prototype at 0330191](https://github.com/chloealimurong/housing-challenge-data-dwellers/tree/033019189d5db91c072a2f479b1a6229ef0a13f6) carries [Apache-2.0](https://github.com/chloealimurong/housing-challenge-data-dwellers/blob/033019189d5db91c072a2f479b1a6229ef0a13f6/LICENSE). Its JavaScript, HTML, R permit method and team-supplied update informed the formulas and interaction design. Its any-state flow (state, county and town pickers, live tract drill-down and the live rural and urban backtest) is the basis of the current any-state explorer. [Regression notes](REGRESSION.md) explain which outputs changed and why.
- The [Pennsylvania snapshot](../public/pa.json), map extracts and local tables are derived products. [Data provenance](DATA_PROVENANCE.md) identifies vintages, licenses, processing and coverage limits. The [test fixtures](../tests/fixtures) include small derived reference outputs and controlled examples. Synthetic test cases are used to exercise edge conditions. They do not enter the benchmark estimates.

## Local presentation tools

The team produced the slide PDF and the tool walkthrough with Playwright and Chromium. The recording shows the working Pennsylvania explorer. A separate caption strip supplies the script. Later interface refinements added illustrative controls and a county contribution summary. Benchmark values and the demonstrated calculations remain the same. FFmpeg converted the capture to H.264. ReportLab generated the two reports. Poppler rendered PDFs for visual inspection. These are separately installed authoring tools. The distributed artifacts contain no copies of the conversion tools, prerecorded voices, music or third-party video. The reports use the data and attributions listed above.
