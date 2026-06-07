#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies (postinstall runs prisma generate)..."
npm install

echo "Installing Playwright Chromium browser (done at build time to avoid startup timeout)..."
export PLAYWRIGHT_BROWSERS_PATH=0
npx playwright install chromium
echo "Playwright ready."

echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
