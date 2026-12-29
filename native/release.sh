#!/usr/bin/env bash
set -euo pipefail
: "${1:?Provide a monotonically increasing game build number}"
npm run build
node native/pack.mjs "$1"
bash native/android/build.sh
bash native/windows/build.sh
node launch/build.mjs
bash native/downloads.sh
