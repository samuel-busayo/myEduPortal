#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies..."
npm install

echo "Installing Playwright chromium browser..."
# Store Playwright browsers in a central cache directory so they persist across builds
export PLAYWRIGHT_BROWSERS_PATH=/opt/render/.cache/playwright
npx playwright install chromium

npm run build
