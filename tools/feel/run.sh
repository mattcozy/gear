#!/bin/sh
# tools/feel/run.sh move|bots [args]   bundles one of the scripts next to it and runs it in Node
S=$1; shift; cd "$(dirname "$0")/../.." && npx rolldown "tools/feel/$S.ts" --platform node --format esm --no-code-splitting -o "/tmp/gear-feel-$$/$S.mjs" >/dev/null && node "/tmp/gear-feel-$$/$S.mjs" "$@"; rm -rf "/tmp/gear-feel-$$"
