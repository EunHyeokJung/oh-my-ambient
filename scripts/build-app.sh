#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$project_dir/build"
work_dir="$(mktemp -d "$project_dir/build/.package.XXXXXX")"
new_app="$work_dir/Oh My Ambient.app"
iconset="$work_dir/Dashboard.iconset"
icon_source="$project_dir/public/app-icon.png"

cleanup() {
  rm -rf "$work_dir"
}
trap cleanup EXIT

mkdir -p "$iconset" "$new_app/Contents/MacOS" "$new_app/Contents/Resources"

if [[ ! -x "$project_dir/build/DesktopDashboardAgent" ]]; then
  echo "Missing native agent. Run npm run build:agent first." >&2
  exit 1
fi
if [[ ! -f "$project_dir/local-dist/index.html" ]]; then
  echo "Missing local dashboard build. Run npm run build:local first." >&2
  exit 1
fi
if [[ ! -f "$project_dir/native/DesktopDashboardAgent/now-playing.js" ]]; then
  echo "Missing now-playing collector script." >&2
  exit 1
fi
if [[ ! -f "$icon_source" ]]; then
  echo "Missing app icon source: $icon_source" >&2
  exit 1
fi

xcrun swift "$project_dir/scripts/make-icon.swift" "$icon_source" "$work_dir/icon-1024.png"

for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$work_dir/icon-1024.png" --out "$iconset/icon_${size}x${size}.png" >/dev/null
  double_size=$((size * 2))
  sips -z "$double_size" "$double_size" "$work_dir/icon-1024.png" --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$new_app/Contents/Resources/Dashboard.icns"

cp "$project_dir/build/DesktopDashboardLauncher" "$new_app/Contents/MacOS/DesktopDashboardLauncher"
cp "$project_dir/native/DesktopDashboardLauncher/Info.plist" "$new_app/Contents/Info.plist"
cp "$project_dir/build/DesktopDashboardAgent" "$new_app/Contents/Resources/DesktopDashboardAgent"
cp "$project_dir/native/DesktopDashboardAgent/now-playing.js" "$new_app/Contents/Resources/NowPlaying.js"
cp "$project_dir/LICENSE" "$project_dir/THIRD_PARTY_NOTICES.md" "$new_app/Contents/Resources/"
cp -R "$project_dir/local-dist" "$new_app/Contents/Resources/Dashboard"
codesign --force --deep --sign - "$new_app" >/dev/null

codesign --verify --deep --strict "$new_app"
bash "$project_dir/scripts/copy-app.sh" "$new_app" "$project_dir/build"
