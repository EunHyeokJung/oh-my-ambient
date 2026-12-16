#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
build_dir="$project_dir/build"
mkdir -p "$build_dir"

xcrun swiftc \
  -O \
  -target "$(uname -m)-apple-macosx13.0" \
  -file-prefix-map "$project_dir=." \
  -framework AppKit \
  -framework Foundation \
  -framework WebKit \
  "$project_dir/native/DesktopDashboardLauncher/LauncherLease.swift" \
  "$project_dir/native/DesktopDashboardLauncher/main.swift" \
  -o "$build_dir/DesktopDashboardLauncher"

codesign --force --sign - "$build_dir/DesktopDashboardLauncher" >/dev/null
echo "Built $build_dir/DesktopDashboardLauncher"
