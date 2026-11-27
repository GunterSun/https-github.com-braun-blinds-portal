#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export PATH="$PWD/.tools/node-v22.14.0-darwin-arm64/bin:$PATH"
export WRANGLER_WRITE_LOGS=false
export WRANGLER_LOG_PATH=.wrangler/logs

echo "1/5 Checking locales & Z-Series catalog..."
node scripts/check-locales.mjs
node --experimental-strip-types scripts/check-z-series-catalog.mjs

echo "2/5 Building production vinext bundle..."
./node_modules/.bin/vinext build
bash scripts/validate-artifact.sh

echo "3/5 Preparing dist/server/wrangler.prod.json for Cloudflare production..."
node -e '
const fs = require("fs");
const cfg = JSON.parse(fs.readFileSync("dist/server/wrangler.json", "utf8"));
cfg.name = "braun-blinds-portal";
cfg.workers_dev = true;
cfg.r2_buckets = [];
cfg.d1_databases = [
  {
    binding: "DB",
    database_name: "braun-blinds-db",
    database_id: "ccb1cd79-53d6-4018-b321-ee4a78d32af9",
    migrations_dir: "../../drizzle",
  },
];
fs.writeFileSync("dist/server/wrangler.prod.json", JSON.stringify(cfg, null, 2));
'

echo "4/5 Applying D1 migrations to remote braun-blinds-db..."
CI=true ./node_modules/.bin/wrangler d1 migrations apply braun-blinds-db --remote --config wrangler.production.jsonc

echo "5/5 Deploying Worker + Static Assets to braunblinds.workers.dev..."
./node_modules/.bin/wrangler deploy --config dist/server/wrangler.prod.json

echo "DONE! Live at: https://braun-blinds-portal.braunblinds.workers.dev"
