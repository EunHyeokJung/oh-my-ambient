#!/bin/bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
cd "$project_dir"
app="build/Oh My Ambient.app"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
target="$work/Oh My Ambient.app"

copy_build() { bash scripts/copy-app.sh "$app" "$work"; }
reject_copy() {
  if copy_build >/dev/null 2>&1; then
    echo "An unrelated target was replaced." >&2
    exit 1
  fi
}
echo "unrelated" > "$target"
reject_copy
grep -qx unrelated "$target"
mv "$target" "$work/sentinel"
ln -s "$work/sentinel" "$target"
reject_copy
test -L "$target"
unlink "$target"
mkdir "$target"
reject_copy
rmdir "$target"
copy_build
copy_build
codesign --verify --deep --strict "$target"
test -x "$target/Contents/Resources/DesktopDashboardAgent"
test -f "$target/Contents/Resources/Dashboard/index.html"
test -f "$target/Contents/Resources/NowPlaying.js"
cmp LICENSE "$target/Contents/Resources/LICENSE"
cmp THIRD_PARTY_NOTICES.md "$target/Contents/Resources/THIRD_PARTY_NOTICES.md"
grep -qx unrelated "$work/sentinel"
echo "Package checks passed."
