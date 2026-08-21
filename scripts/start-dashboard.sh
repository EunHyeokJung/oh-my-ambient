#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
agent="$project_dir/build/DesktopDashboardAgent"
static_root="$project_dir/local-dist"
target_app="/Applications/Oh My Ambient.app"

if [[ ! -x "$agent" || ! -f "$static_root/index.html" ]]; then
  cd "$project_dir"
  npm run build:local >/dev/null
  bash "$project_dir/scripts/build-agent.sh" >/dev/null
fi

if [[ ! -d "$target_app" ]]; then
  bash "$project_dir/scripts/build-shortcut.sh" >/dev/null
fi

open "$target_app"
