#!/usr/bin/env bash
# Reference benchmark: run the kit starter's main.ts twice, time each run, check byte-identical output.
# Usage: bash work/bench-starter.sh <starter-dir>
set -euo pipefail
starter="$1"
cd "$starter"
rm -rf /tmp/mtc-a /tmp/mtc-b
for d in a b; do
  s=$(date +%s%N)
  MAKEFUN_OUTPUT_DIR=/tmp/mtc-$d node main.ts
  e=$(date +%s%N)
  echo "run $d: $(( (e - s) / 1000000 )) ms"
done
sha256sum /tmp/mtc-a/dossier.json /tmp/mtc-b/dossier.json
if diff -r /tmp/mtc-a /tmp/mtc-b >/dev/null; then echo "output: IDENTICAL"; else echo "output: DIFFERS"; fi
wc -c /tmp/mtc-a/dossier.json
find /tmp/mtc-a -type f | wc -l
