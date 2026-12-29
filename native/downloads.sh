#!/usr/bin/env bash
set -euo pipefail
cd dist/download
# Write new single-file archives so an old build cannot leave extra entries.
for pair in Android:apk Windows:exe; do
  name="Jumpers-${pair%:*}.zip"
  app="Jumpers.${pair#*:}"
  zip -q -X - "$app" > "$name.tmp"
  unzip -p "$name.tmp" "$app" | cmp - "$app"
  mv "$name.tmp" "$name"
done
sha256sum Jumpers.exe Jumpers.apk Jumpers-Android.zip Jumpers-Windows.zip > SHA256SUMS.txt
