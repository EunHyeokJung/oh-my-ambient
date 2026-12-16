#!/bin/bash
# Copy a verified local build. Never change Desktop items or stop a running app.
set -euo pipefail

source_app="${1:?Missing source app}"
directory="${2:?Missing destination directory}"
identifier="com.austinjung.desktop-dashboard"
target="$directory/Oh My Ambient.app"

check_bundle() {
  local path="$1"
  if [[ -L "$path" || ! -d "$path" || ! -x "$path/Contents/MacOS/DesktopDashboardLauncher" ]] ||
     [[ "$(plutil -extract CFBundleIdentifier raw -o - "$path/Contents/Info.plist" 2>/dev/null)" != "$identifier" ]]; then
    echo "Refusing to replace or copy an unrelated file at $path" >&2
    exit 1
  fi
}

check_bundle "$source_app"
codesign --verify --deep --strict "$source_app"
if [[ ! -d "$directory" || -L "$directory" || ! -w "$directory" ]]; then
  echo "A writable destination directory is required." >&2
  exit 1
fi

# Stage and verify on the destination volume before moving an existing copy.
stage="$(mktemp -d "$directory/.ambient.XXXXXX")"
cleanup() {
  if [[ -d "$stage/previous.app" && ! -e "$target" && ! -L "$target" ]]; then
    mv "$stage/previous.app" "$target" || return
  fi
  if [[ -d "$stage/previous.app" && "$finished" != "yes" ]]; then
    echo "Previous copy retained at $stage/previous.app" >&2
    return
  fi
  rm -rf "$stage"
}
finished=no
trap cleanup EXIT
ditto "$source_app" "$stage/new.app"
codesign --verify --strict --deep "$stage/new.app"
if [[ -e "$target" || -L "$target" ]]; then
  check_bundle "$target"
  if pgrep -f -x "$target/Contents/MacOS/DesktopDashboardLauncher( .*)?" >/dev/null; then
    echo "Quit Oh My Ambient before replacing this copy." >&2
    exit 1
  fi
  mv "$target" "$stage/previous.app"
fi
mv "$stage/new.app" "$target"
finished=yes
echo "$target"
