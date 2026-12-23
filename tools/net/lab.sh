#!/bin/sh
# tools/net/lab.sh SCRIPT   bundles one of the scripts next to it and runs it in Node
cd "$(dirname "$0")/../.." && npx rolldown "tools/net/$1.ts" --platform node --format esm --no-code-splitting -o "/tmp/gear-net/$1.mjs" >/dev/null && exec node "/tmp/gear-net/$1.mjs" "$2" "$3"
