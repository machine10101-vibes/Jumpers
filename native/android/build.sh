#!/usr/bin/env bash
set -eu
: "${JUMPERS_KEYS:?}" "${ANDROID_JAR:?}" "${BUILD_TOOLS:?}"
B="$BUILD_TOOLS"
A="$(pwd)/dist/apk"
mkdir -p "$A/classes"
if [ -n "${ECJ_JAR:-}" ]; then
 java -jar "$ECJ_JAR" -1.8 -proc:none -bootclasspath "$ANDROID_JAR" -d "$A/classes" native/android/GameActivity.java
else
 javac -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -d "$A/classes" native/android/GameActivity.java
fi
"$B/d8" --lib "$ANDROID_JAR" --min-api 26 --output "$A" "$A"/classes/online/jumpers/game/*.class
"$B/aapt2" compile --dir native/res -o "$A/res.zip"
"$B/aapt2" link -I "$ANDROID_JAR" --manifest native/android/AndroidManifest.xml -A dist/assets -o "$A/raw.apk" "$A/res.zip"
(cd "$A" && zip -q raw.apk classes.dex)
"$B/zipalign" -f -p 4 "$A/raw.apk" "$A/aligned.apk"
app=dist/download/Jumpers.apk
"$B/apksigner" sign --ks "$JUMPERS_KEYS/jumpers.p12" --ks-key-alias jumpers --ks-pass "file:$JUMPERS_KEYS/password" --out "$app" "$A/aligned.apk"
"$B/apksigner" verify --verbose --print-certs "$app"
"$B/aapt" dump badging "$app" | head -15
