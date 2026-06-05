#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies (postinstall runs prisma generate)..."
npm install

echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (Playwright + migrations handled at startup)"
