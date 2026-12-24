#!/usr/bin/env bash
# Builds the image and runs the probe twice: headless first (cheapest to
# operate), then headed under xvfb (hardest to tell from a person's browser).
# Both runs together are a few dozen requests to HRTC.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out

docker build -t hrtc-probe .

run () {
  echo
  echo "===== $1 run ====="
  docker run --rm -e MODE="$1" -e OUT_DIR=/out -v "$(pwd)/out:/out" hrtc-probe 2>&1 | tee "out/$1.log" || true
}

run headless
run headed

echo
echo "Verdicts (0 = served, 2 = blocked, 1 = error): see out/headless.log and out/headed.log"
echo "Artifacts: out/probe-result.json (overwritten by the last run), out/*.png, out/results.html"
