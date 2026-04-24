#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies..."
npm install

echo "Installing Playwright browsers..."
npx playwright install chromium

npm run build
