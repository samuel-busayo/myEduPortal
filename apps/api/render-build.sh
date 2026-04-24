#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies..."
npm install

echo "Installing Playwright browsers..."
# Fallback mechanism if --with-deps fails due to missing root permissions in Render
npx playwright install --with-deps || npx playwright install chromium

npm run build
