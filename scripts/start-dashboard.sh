#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
cd "$project_dir"
npm run build:app
open "$project_dir/build/Oh My Ambient.app"
