#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export PATH="$PWD/.tools/node-v22.14.0-darwin-arm64/bin:$PATH"
export WRANGLER_WRITE_LOGS=false
export WRANGLER_LOG_PATH=.wrangler/logs

echo "1/4 Checking locales & Z-Series catalog..."
node scripts/check-locales.mjs
node --experimental-strip-types scripts/check-z-series-catalog.mjs

echo "2/4 Building production vinext bundle..."
./node_modules/.bin/vinext build
bash scripts/validate-artifact.sh

echo "3/4 Applying D1 migrations to remote braun-blinds-db..."
./node_modules/.bin/wrangler d1 migrations apply braun-blinds-db --remote --config wrangler.production.jsonc

echo "4/4 Deploying Worker + Static Assets to braunblinds.workers.dev..."
./node_modules/.bin/wrangler deploy --config wrangler.production.jsonc

echo "DONE! Live at: https://braun-blinds-portal.braunblinds.workers.dev"
