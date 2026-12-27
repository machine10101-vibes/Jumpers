#!/usr/bin/env bash
set -euo pipefail
: "${1:?Provide a monotonically increasing game build number}"
npm run build
node native/pack.mjs "$1"
bash native/android/build.sh
bash native/windows/build.sh
node launch/build.mjs
(cd dist/download && sha256sum Jumpers.exe Jumpers.apk >SHA256SUMS.txt)
