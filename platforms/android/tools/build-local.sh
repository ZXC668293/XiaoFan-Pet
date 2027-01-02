#!/usr/bin/env bash
set -euo pipefail

# Termux / 无 Android Studio 环境下的本地 debug 构建入口。
# 需要：aapt、d8、zipalign、apksigner、kotlinc、keytool、java。
# ANDROID_JAR 必须指向 API 35 的 android.jar。
# SKIP_WEB_BUILD=1 可跳过 npm run build:web（默认会先刷新网页产物）。

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$ANDROID_DIR/../.." && pwd)"
APP_DIR="$ANDROID_DIR/app"
BUILD_DIR="$ANDROID_DIR/build/local"
STAGE_DIR="$BUILD_DIR/assets"
MANIFEST="$APP_DIR/src/main/AndroidManifest.xml"
MANIFEST_LOCAL="$BUILD_DIR/manifest/AndroidManifest.xml"
RES_DIR="$APP_DIR/src/main/res"
SRC_DIR="$APP_DIR/src/main/java"
WEB_DIR="$REPO_ROOT/.build/web"

AAPT="${AAPT:-aapt}"
KOTLINC="${KOTLINC:-kotlinc}"
D8="${D8:-d8}"
APKSIGNER="${APKSIGNER:-apksigner}"
ZIPALIGN="${ZIPALIGN:-zipalign}"
KEYTOOL="${KEYTOOL:-keytool}"
ANDROID_JAR="${ANDROID_JAR:-${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}/platforms/android-35/android.jar}"

if [ ! -f "$ANDROID_JAR" ]; then
  echo "找不到 android.jar。请设置 ANDROID_JAR=/path/to/android-35/android.jar" >&2
  exit 1
fi

if [ "${SKIP_WEB_BUILD:-0}" != "1" ]; then
  if [ ! -d "$REPO_ROOT/node_modules" ]; then
    echo "缺少 node_modules。请先在仓库根目录执行：npm ci --ignore-scripts --no-audit --no-fund" >&2
    exit 1
  fi
  (cd "$REPO_ROOT" && npm run build:web)
fi

if [ ! -f "$WEB_DIR/player.js" ] || [ ! -d "$WEB_DIR/clips" ]; then
  echo "缺少 .build/web 产物。请先执行 npm run build:web。" >&2
  exit 1
fi

rm -rf "$BUILD_DIR"
mkdir -p "$STAGE_DIR/clips" "$BUILD_DIR/gen" "$BUILD_DIR/dex" "$BUILD_DIR/manifest"

# aapt v1 需要 manifest 的 package 属性；Gradle 工程使用 namespace，不把该属性写进源文件。
sed 's#<manifest xmlns:android="http://schemas.android.com/apk/res/android"#<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="dev.xiaofan.pet.theatre"#' \
  "$MANIFEST" > "$MANIFEST_LOCAL"

# 只放入真正需要的页面、播放器、图标和素材；预览页与校验文件不进入 APK。
cp "$APP_DIR/src/main/assets/android.html" "$STAGE_DIR/"
cp "$APP_DIR/src/main/assets/android.css" "$STAGE_DIR/"
cp "$APP_DIR/src/main/assets/android-app.js" "$STAGE_DIR/"
cp "$WEB_DIR/player.js" "$STAGE_DIR/"
cp "$WEB_DIR/icon.png" "$STAGE_DIR/"
if [ -d "$WEB_DIR/voices" ]; then cp -R "$WEB_DIR/voices" "$STAGE_DIR/"; fi
if [ -d "$WEB_DIR/ui" ]; then cp -R "$WEB_DIR/ui" "$STAGE_DIR/"; fi
if [ -d "$WEB_DIR/skins" ]; then cp -R "$WEB_DIR/skins" "$STAGE_DIR/"; fi
if [ -d "$WEB_DIR/songs" ]; then cp -R "$WEB_DIR/songs" "$STAGE_DIR/"; fi
cp -R "$WEB_DIR/clips/." "$STAGE_DIR/clips/"

"$AAPT" package -f \
  -M "$MANIFEST_LOCAL" \
  -S "$RES_DIR" \
  -A "$STAGE_DIR" \
  -I "$ANDROID_JAR" \
  -F "$BUILD_DIR/resources.apk" \
  -J "$BUILD_DIR/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 35 \
  --version-code 13 \
  --version-name "0.3.1-android.13" \
  -0 wav -0 webm -0 webp -0 png -0 mp3 -0 ogg

mapfile -t SOURCES < <(find "$SRC_DIR" -name '*.kt' -print | sort)
"$KOTLINC" "${SOURCES[@]}" \
  -classpath "$ANDROID_JAR" \
  -no-jdk \
  -jvm-target 17 \
  -include-runtime \
  -d "$BUILD_DIR/app.jar"

"$D8" --lib "$ANDROID_JAR" --min-api 26 --output "$BUILD_DIR/dex" "$BUILD_DIR/app.jar"

(
  cd "$BUILD_DIR/dex"
  "$AAPT" add "$BUILD_DIR/resources.apk" classes.dex >/dev/null
)

"$ZIPALIGN" -f 4 "$BUILD_DIR/resources.apk" "$BUILD_DIR/aligned.apk"

KEYSTORE="$ANDROID_DIR/build/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL" -genkeypair \
    -keystore "$KEYSTORE" \
    -storepass android \
    -keypass android \
    -alias androiddebugkey \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null
fi

OUT="$BUILD_DIR/xiaofan-pet-debug.apk"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias androiddebugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out "$OUT" \
  "$BUILD_DIR/aligned.apk"

"$APKSIGNER" verify --verbose "$OUT"
"$AAPT" dump badging "$OUT" | grep -E '^(package:|sdkVersion:|targetSdkVersion:|uses-permission:)' || true
ls -lh "$OUT"
