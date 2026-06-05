#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies (postinstall runs prisma generate)..."
npm install

echo "Installing Playwright Chromium browser (stored in node_modules for Render persistence)..."
export PLAYWRIGHT_BROWSERS_PATH=0
npx playwright install chromium

echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build successful! (DB migrations run at startup via start command)"
