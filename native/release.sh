#!/usr/bin/env bash
set -euo pipefail
: "${1:?Provide a monotonically increasing game build number}"
npm run build
cp brand/jumpers.png dist/jumpers-logo.png
node native/pack.mjs "$1"
bash native/android/build.sh
bash native/windows/build.sh
node launch/build.mjs
bash native/downloads.sh
