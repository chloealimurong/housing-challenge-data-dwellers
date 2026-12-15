# Data Dwellers submission checklist

**December 12, 2026 · Pennsylvania · Draft branch for team review**

The tool and presentation files are ready for team review. The county rankings are a separate proposal based on the Pennsylvania draft. Merging, deployment, media hosting and submission require separate decisions. The [public team repository](https://github.com/chloealimurong/housing-challenge-data-dwellers) still needs the approved release. Only the Team Leader submits through HackHQ. Use the latest **pushed** commit SHA after final verification. The team’s extended deadline is **December 21, 2026 at 11:59 p.m. Eastern**. Aim to settle the release by December 17.

## Eligibility and repository checks

| Status | Check | Evidence or action before submission |
| --- | --- | --- |
| Done locally | Reproducible setup | Separate checkout, locked installation, original source downloads and full rebuild succeeded. The county snapshot and all 134 local tables and map files matched byte for byte. [Commands](README.md) |
| Done locally | Automated tests | The county rankings branch passed 38 Python tests, 17 TypeScript tests and 11 Chromium tests with the generated local tables. The 201 county and policy combinations matched the comparison CSV. The portable browser test disables networking. Hosted CI still needs to pass on the final commit. |
| Done locally | Scope | Pennsylvania, five-year housing stock change, baseline, one ADU, higher density around major transit and 50% fee reduction. All 67 counties contribute to baseline. Transit effects cover 54 counties. |
| Done locally | Source acquisition | The scripts rebuild all required inputs. No raw source dumps or large analytical outputs in the candidate tree. Historical files remain in earlier repository history. [Provenance](docs/DATA_PROVENANCE.md) |
| Done locally | License, inventory and local checks | Apache-2.0, LICENSE and NOTICE are included. `make check` verified the inventory and npm reported zero known vulnerabilities. Review the bundled development-tool notices in [disclosures](docs/DISCLOSURES.md) against the final SBOM. |
| Open | Secret scanning and push protection | Gitleaks found no leaks in the candidate source. An administrator must verify hosted secret scanning and push protection and resolve all open alerts. |
| Open | Dependabot | The alert setting was disabled at the repository check. Enable alerts, confirm the dependency graph and inspect findings. The update schedule covers npm, uv and Actions. |
| Open | CodeQL and CI | Confirm both hosted analyses and full CI on the final revision. Resolve critical/high findings or document any accepted justification. |
| Open | Registered team | Confirm that all contributors who developed the submission are registered and eligible, the approved team has one to five members, each participant belongs to one team, and any later roster change has administrator approval. Verify the designated Team Leader can access [HackHQ](https://hackhq.io/events/c5Z5RfPFh7/submit). [Rules §§2–7](https://housingchallenge.turnout.rocks/rules.html) |
| Open | Contributors and rights | Each contributor should confirm licensing and previous AI/service use, check the assumptions and be able to explain the code. |
| Open | Public release | Before merging, replace the current Pages source-branch configuration with an approved plan to serve the built site. Obtain release approval before changing the site or hosting any artifact. Check the final public branch, all links and anonymous access. Follow the [repository guide](docs/REPO_SETUP_GUIDE.md). |

## Deliverables

| Status | Item | Location or remaining action |
| --- | --- | --- |
| Done locally | Working explorer | `Pennsylvania-Explorer.html` opens offline. `dist/` is the static site. Verify the approved public URL on desktop and mobile. |
| Done locally | Slide deck | `Data-Dwellers.pdf` has 11 slides of 30 allowed. [Finalist presentation guide](docs/PRESENTATION_GUIDE.md) |
| File done, public access open | Demo | `Walkthrough.mp4` runs 3 minutes 12 seconds. Captions provide the narration. Check playback while signed out after approved hosting. [Script](docs/DEMO_SCRIPT.md) |
| Done locally | Model and assumptions | `Model-and-Assumptions.pdf` has 11 pages of 25 allowed. [Source](docs/MODEL_AND_ASSUMPTIONS.md) |
| Open | Source code | After review and approval, merge the verified candidate into the submission branch. Verify the public checkout from a separate machine or runner. |
| Open | GitHub SBOM | Export SPDX JSON from the final public repository under Insights → Dependency graph → Export SBOM. Reconcile licenses and versions against [the local inventory](docs/DEPENDENCIES.md), lockfiles and workflows. |
| Done locally | Policy comparison | `Policy-Scenario-Comparison.pdf` has 3 pages of 4 allowed. [Source](docs/POLICY_SCENARIO_COMPARISON.md) |
| Done locally | Provenance and disclosures | [Data sources and limitations](docs/DATA_PROVENANCE.md) and [disclosures](docs/DISCLOSURES.md) cover this build. Historical contributor confirmation remains open. |

The optional [county rankings](docs/COUNTY_RANKINGS.md) include a supplemental four-page brief and a reproducible comparison table. The original policy comparison remains a separate deliverable.

Release files are kept under `output/submission/` outside the tracked source tree. The any-state flow was exercised with simulated Census, TIGERweb and transit responses, including a Pennsylvania round trip and a browser test for Delaware. A real-key session remains unverified. The Pennsylvania comparison, maps, reports and recorded demonstration need no key.

## Final handoff

After approval, verify public artifacts and the repository settings, export the final SBOM, and rehearse with the public build. Record the public commit and branch. The Team Leader should confirm their name and email, project name, Pennsylvania as the state, public repository URL, final pushed SHA and signed-out slide PDF and video URLs in HackHQ. Confirm all files and links, submit and retain the receipt. Repeat the SHA check after any subsequent push before the deadline.
