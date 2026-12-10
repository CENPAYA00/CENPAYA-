#!/usr/bin/env bash
# Optional cleanup after production confirms zero gateway_legacy_fallback logs for several days
# and LEGACY_FALLBACK=off has been live without errors. This does not change Cloudflare.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -d api-worker ]; then git rm -r api-worker; fi
if [ -f .github/workflows/api-worker-ci.yml ]; then git rm .github/workflows/api-worker-ci.yml; fi
node -e '
const fs=require("fs");
const p=JSON.parse(fs.readFileSync("package.json","utf8"));
for(const k of Object.keys(p.scripts||{})) if(k.startsWith("api-worker:")) delete p.scripts[k];
fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n");
'
echo "Source cleanup checked. Keep the deployed cenpaya-api Worker until fallback traffic is zero; Cloudflare cron, bindings and service deletion must be handled separately."
