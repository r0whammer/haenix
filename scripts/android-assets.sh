#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
assets=$(realpath -m -- "${1:?Supply a new Android assets directory}")
mkdir -- "$assets"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cp -r src android/package.blood "$work/"
cp android/editor.blood "$work/src/offline_export.blood"
if [[ ${2:-} == --browser-test ]]; then
  # Exercise the same Blood entry point in offline Chromium, outside the APK.
  (cd "$work"; BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$assets/editor.wasm")
else
  ndk=${ANDROID_NDK_HOME:-"$HOME/Android/Sdk/ndk/30.0.16248370"}
  bin="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin"
  [[ -x "$bin/clang" ]] || { echo "Install Linux Android NDK r30 under $ndk" >&2; exit 1; }
  lib="$(dirname "$assets")/lib/arm64-v8a"
  mkdir -p "$lib"
  (
    cd "$work"
    ANDROID_NDK_HOME="$ndk" ANDROID_NDK_ROOT="$ndk" BLOOD_CC="$bin/clang" \
      blood build --emit staticlib --target android-arm64 --emit-header editor.h -o libeditor.a
  )
  "$bin/clang" --target=aarch64-linux-android28 -I"$work" -fPIC -shared \
    -Wl,-z,max-page-size=16384 -Wl,--no-undefined -Wl,--exclude-libs,ALL \
    android/bridge.c "$work/libeditor.a" -lm -llog -o "$lib/libhaenix.so"
  "$bin/llvm-strip" --strip-unneeded "$lib/libhaenix.so"
fi
# Keep the original gzip streams intact through Android resource packaging.
cp scripts/packages/packages.tsv.gz "$assets/packages.bin"
cp scripts/packages/options.jsonl.gz "$assets/options.bin"
sdk=$(dirname "$(readlink -f "$(command -v blood)")")
cat scripts/packages/PACKAGES-NOTICES.txt "$sdk"/{LICENSE,THIRD-PARTY-NOTICES.md,UNICODE-LICENSE.txt} > "$assets/notices.txt"
