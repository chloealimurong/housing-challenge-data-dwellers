# Security policy

Use the repository's private vulnerability reporting option when available, or contact a project maintainer privately. Avoid including credentials or personal data. Include the affected version, the behavior and a minimal way to reproduce the issue.

The Pennsylvania benchmark runs without credentials. Optional live Census requests use a key supplied in the browser. Keep real keys out of source files, examples, reports, recordings, traces and logs. If a real credential is exposed, revoke or rotate it immediately.

Repository maintainers should verify secret scanning, push protection, dependency alerts and CodeQL for the release commit. [Repository setup](docs/REPO_SETUP_GUIDE.md) and the [release checklist](SUBMISSION_CHECKLIST.md) track those checks.
