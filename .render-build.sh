#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies (this also runs prisma generate via postinstall)..."
npm install

echo "Installing Playwright Chromium browser (stored in node_modules for Render persistence)..."
export PLAYWRIGHT_BROWSERS_PATH=0
npx playwright install chromium

echo "Building API TypeScript..."
cd apps/api && npm run build
cd ../..

echo "Running database migrations..."
npx prisma migrate deploy --schema=packages/db/prisma/schema.prisma

echo "Build successful!"
