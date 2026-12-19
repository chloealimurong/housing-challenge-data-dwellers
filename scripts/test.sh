#!/usr/bin/env sh
# Runs the automated tests. Needs Node 20 or later and nothing else.
set -eu
cd "$(dirname "$0")/.."
node --check main.js
node --test tests/*.test.js
