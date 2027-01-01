#!/usr/bin/env bash
set -eu
: "${ZIG:?}" "${WEBVIEW2:?}"
mkdir -p dist/win
cp brand/jumpers.ico dist/win/brand.ico
cp native/windows/app.rc dist/assets/index.html "$WEBVIEW2/build/native/x64/WebView2Loader.dll" "$WEBVIEW2/LICENSE.txt" dist/win/
printf '#include <eventtoken.h>\n' >dist/win/EventToken.h
(cd dist/win && "$ZIG" rc /fo app.res app.rc)
"$ZIG" cc -target x86_64-windows-gnu -U_WIN32_WINNT -D_WIN32_WINNT=0x0A00 -Os -s -Wl,--subsystem,windows -Idist/win -I"$WEBVIEW2/build/native/include" native/windows/launcher.c dist/win/app.res -lole32 -luser32 -lshell32 -lgdi32 -o dist/download/Jumpers.exe
