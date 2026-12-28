#!/bin/sh
# Builds afondo.wasm with Blood 0.0.25. OPT=z makes it smaller, OPT=3 faster.
set -eu
cd "$(dirname "$0")/../blood"
blood build af.root -o "${OUTF:-afondo.wasm}" --emit cdylib --target wasm32-unknown-unknown --opt "${OPT:-3}"
