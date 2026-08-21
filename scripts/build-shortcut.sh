#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
applications_dir="/Applications"
desktop_dir="$(osascript -e 'POSIX path of (path to desktop folder)')"
desktop_dir="${desktop_dir%/}"
target_app="$applications_dir/Oh My Ambient.app"
desktop_app="$desktop_dir/Oh My Ambient.app"
desktop_alias="$desktop_dir/Oh My Ambient"
# Remove the legacy pre-rename Desktop app when upgrading an older local install.
legacy_app="$desktop_dir/my dashboard.app"
work_dir="$(mktemp -d)"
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

xcrun swiftc \
  -O \
  -framework AppKit \
  -framework Foundation \
  -framework WebKit \
  "$project_dir/native/DesktopDashboardLauncher/main.swift" \
  -o "$new_app/Contents/MacOS/DesktopDashboardLauncher"
cp "$project_dir/native/DesktopDashboardLauncher/Info.plist" "$new_app/Contents/Info.plist"
cp "$project_dir/build/DesktopDashboardAgent" "$new_app/Contents/Resources/DesktopDashboardAgent"
cp "$project_dir/native/DesktopDashboardAgent/now-playing.js" "$new_app/Contents/Resources/NowPlaying.js"
cp -R "$project_dir/local-dist" "$new_app/Contents/Resources/Dashboard"
codesign --force --deep --sign - "$new_app" >/dev/null

if [[ -e "$target_app" ]]; then
  mv "$target_app" "$work_dir/previous-applications.app"
fi
mv "$new_app" "$target_app"
if [[ -e "$desktop_app" ]]; then
  mv "$desktop_app" "$work_dir/previous-desktop.app"
fi
if [[ -e "$desktop_alias" ]]; then
  mv "$desktop_alias" "$work_dir/previous-desktop-alias"
fi
if [[ -e "$legacy_app" ]]; then
  mv "$legacy_app" "$work_dir/legacy.app"
fi
osascript - "$target_app" "$desktop_dir" <<'APPLESCRIPT'
on run arguments
  set targetPath to item 1 of arguments
  set desktopPath to item 2 of arguments
  tell application "Finder"
    set targetItem to POSIX file targetPath as alias
    set desktopFolder to POSIX file desktopPath as alias
    set desktopShortcut to make new alias file at desktopFolder to targetItem
    set name of desktopShortcut to "Oh My Ambient"
  end tell
end run
APPLESCRIPT

echo "$target_app"
echo "$desktop_alias"
