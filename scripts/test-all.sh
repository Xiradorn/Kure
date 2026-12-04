#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --test Kure/App/tests/*.test.mjs
node --test services/mcp/test/*.test.mjs
node --test services/drive/test/*.test.mjs
node --test clients/android/test/*.test.mjs
node scripts/check-private-data.mjs
