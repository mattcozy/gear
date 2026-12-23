#!/bin/sh
# the whole game with its front desk, on this computer only: http://localhost:8799  (npx vite build first)
cd "$(dirname "$0")/../.." && WRANGLER_SEND_METRICS=false exec "${WRANGLER:-/home/claude/work/wr/node_modules/.bin/wrangler}" dev --local --ip 127.0.0.1 --port "${1:-8799}"
