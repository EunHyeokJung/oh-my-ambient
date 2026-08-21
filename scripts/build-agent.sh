#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
build_dir="$project_dir/build"
mkdir -p "$build_dir"

xcrun swiftc \
  -O \
  -whole-module-optimization \
  -framework AppKit \
  -framework Foundation \
  -framework IOKit \
  -framework Metal \
  -framework Network \
  -framework SystemConfiguration \
  "$project_dir/native/DesktopDashboardAgent/HTTPPolicy.swift" \
  "$project_dir/native/DesktopDashboardAgent/SMCReader.swift" \
  "$project_dir/native/DesktopDashboardAgent/main.swift" \
  -o "$build_dir/DesktopDashboardAgent"

codesign --force --sign - "$build_dir/DesktopDashboardAgent" >/dev/null
echo "Built $build_dir/DesktopDashboardAgent"
