#!/usr/bin/env bash
set -e

echo "Configuring Android project..."

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$SCRIPT_DIR/gen/android"
MANIFEST_PATH="$ANDROID_DIR/app/src/main/AndroidManifest.xml"

if [ ! -f "$MANIFEST_PATH" ]; then
  echo "AndroidManifest.xml not found at $MANIFEST_PATH. Run 'bun run tauri:android:init' first." >&2
  exit 1
fi

bun - "$MANIFEST_PATH" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'

const manifestPath = process.argv[2]
let xml = readFileSync(manifestPath, 'utf8')

const activityRe = /(<activity\b[^>]*?)(>)/s
if (!activityRe.test(xml)) {
  throw new Error('Could not find <activity> element in AndroidManifest.xml')
}

xml = xml.replace(activityRe, (full, openTag, closeBracket) => {
  if (/android:screenOrientation\s*=/.test(openTag)) {
    return `${openTag.replace(/android:screenOrientation\s*=\s*"[^"]*"/, 'android:screenOrientation="sensorLandscape"')}${closeBracket}`
  }

  return `${openTag}\n            android:screenOrientation="sensorLandscape"${closeBracket}`
})

writeFileSync(manifestPath, xml, 'utf8')
console.log('Set android:screenOrientation="sensorLandscape" in AndroidManifest.xml')
JS
