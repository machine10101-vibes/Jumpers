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
# Unique names keep old Download Manager entries and cached releases separate.
version=$(sed -n 's/.*android:versionName="\([0-9.]*\)".*/\1/p' ../../native/android/AndroidManifest.xml)
test -n "$version"
apk="Jumpers-$version.apk"
archive="Jumpers-$version-Android.zip"
cp Jumpers.apk "$apk"
zip -q -X - "$apk" > "$archive"
unzip -p "$archive" "$apk" | cmp - Jumpers.apk
sha256sum Jumpers.exe Jumpers.apk Jumpers-Android.zip Jumpers-Windows.zip "$apk" "$archive" > SHA256SUMS.txt
