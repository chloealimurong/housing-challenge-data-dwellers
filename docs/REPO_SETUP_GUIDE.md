# Repository verification

The release requires a public repository with a runnable default branch. A local checkout alone cannot demonstrate the hosted security settings. A repository administrator should verify each control and retain the evidence with the final commit.

1. Confirm repository visibility, contributor permissions and the release branch. Obtain team approval before publishing the candidate.
2. In GitHub's security settings, verify secret scanning and push protection. Review open alerts. Rotate any exposed credentials promptly. Enable private vulnerability reporting for confidential reports.
3. Use the [advanced CodeQL workflow](../.github/workflows/codeql.yml) for both Python and JavaScript/TypeScript. Check for conflicting default setup. Confirm both analyses run against the release commit and review their findings.
4. Verify dependency graph and Dependabot alerts. The [update schedule](../.github/dependabot.yml) covers npm, uv and GitHub Actions. A checked-in schedule alone cannot establish alert status.
5. Verify the [CI workflow](../.github/workflows/ci.yml) completes with the full Pennsylvania data build and browser tests. Resolve any open critical or high alerts or document an accepted justification with supporting evidence.
6. Under **Insights → Dependency graph → Export SBOM**, export the final SPDX JSON. Compare every dependency and version with the [inventory](DEPENDENCIES.md), the lockfiles, the action pins and [disclosures](DISCLOSURES.md). Resolve discrepancies, unknown terms and conflicts. Repeat after dependency changes.
7. Test public links in a signed-out browser. Confirm the public tool retains its notices, all tract files load, the video plays without an account and every PDF opens. Only the Team Leader submits the final pushed commit SHA and verified links.

See [the challenge checklist](../SUBMISSION_CHECKLIST.md) for the remaining decisions.
