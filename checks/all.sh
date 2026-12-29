#!/usr/bin/env bash
# Test a running disposable local deployment, optionally starting the included Compose stack.
set -eu
cd "$(dirname "$0")/.."
if [ "${RUN_NATIVE:-0}" = "1" ]; then
  python3 checks/contract.py
else
  docker compose up --build -d --wait
  docker compose exec -T -e APP_ROOT=http://127.0.0.1:8187 h5 python checks/contract.py
fi
pnpm --dir web install --ignore-scripts --frozen-lockfile --config.auto-install-peers=false
if [ -z "${CHROME_PATH:-}" ]; then
  pnpm --dir web exec playwright install chromium
fi
node checks/journey.cjs
node checks/ondevice.cjs
node checks/performance.cjs

