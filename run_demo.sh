#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f "docs/data/bundle.js" ]; then
  echo "[StrikeSense] docs/data/bundle.js not found. Running python3 ai/run_all.py ..."
  if [ -x ".venv/bin/python" ]; then
    .venv/bin/python ai/run_all.py
  else
    python3 ai/run_all.py
  fi
fi

echo "[StrikeSense] Opening docs/index.html in default browser (100% offline)..."
if command -v open >/dev/null 2>&1; then
  open "docs/index.html"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "docs/index.html"
else
  echo "Open $(pwd)/docs/index.html in your browser."
fi
