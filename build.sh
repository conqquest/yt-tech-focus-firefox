#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist/chromium

# 1. Firefox / Zen / AMO package
zip -r dist/techtube-focus.xpi manifest.json icons src -x "*.DS_Store"
cp dist/techtube-focus.xpi dist/techtube-focus.zip

# 2. Chromium (Chrome / Brave / Edge / Vivaldi) unpacked folder & zip
cp manifest.chromium.json dist/chromium/manifest.json
cp -r icons src dist/chromium/
(
  cd dist/chromium
  zip -r ../techtube-focus-chromium.zip manifest.json icons src -x "*.DS_Store"
)

echo "Built Firefox & Chromium packages:"
echo "  - $(pwd)/dist/techtube-focus.zip (Firefox / AMO)"
echo "  - $(pwd)/dist/techtube-focus.xpi (Firefox Dev / Zen / LibreWolf)"
echo "  - $(pwd)/dist/chromium/ (Unpacked for Chrome / Brave / Edge)"
echo "  - $(pwd)/dist/techtube-focus-chromium.zip (Chrome Web Store)"
