#!/bin/sh
# the whole game with its front desk, on this computer only: http://localhost:8799  (npx vite build first)  CONFIG=public switches public matches on
P="${1:-8799}"; [ $# -gt 0 ] && shift; cd "$(dirname "$0")/../.." && WRANGLER_SEND_METRICS=false exec "${WRANGLER:-/home/claude/work/wr/node_modules/.bin/wrangler}" dev --local --config "tools/net/${CONFIG:-local}.jsonc" --persist-to "${STATE:-/tmp/gear-desk}" --ip 127.0.0.1 --port "$P" "$@"
