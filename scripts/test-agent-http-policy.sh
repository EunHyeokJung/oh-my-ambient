#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
work_dir="$(mktemp -d)"

cleanup() {
  rm -rf "$work_dir"
}
trap cleanup EXIT

xcrun swiftc \
  "$project_dir/native/DesktopDashboardLauncher/LauncherLease.swift" \
  "$project_dir/native/DesktopDashboardAgent/PlaybackSampler.swift" \
  "$project_dir/native/DesktopDashboardAgent/Sampling.swift" \
  "$project_dir/native/DesktopDashboardAgent/HTTPPolicy.swift" \
  "$project_dir/tests/native-http-policy.swift" \
  -o "$work_dir/native-http-policy-tests"

"$work_dir/native-http-policy-tests"
