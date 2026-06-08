#!/usr/bin/env bash
# exit on error
set -o errexit

# Prevent Playwright's postinstall hook from trying to download its own
# 170MB Chromium binary — we install Google Chrome Stable below instead.
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

echo "Installing npm dependencies..."
npm install --no-audit --no-fund

echo "Generating Prisma Client..."
npx prisma generate --schema=packages/db/prisma/schema.prisma || true

echo "Checking for existing Playwright Chromium installation..."
export PLAYWRIGHT_BROWSERS_PATH="$PWD/node_modules/.cache/playwright"
export CI=1

if ls "$PLAYWRIGHT_BROWSERS_PATH"/chromium-* 1> /dev/null 2>&1; then
  echo "Chromium is already installed in node_modules/.cache. Skipping download!"
else
  echo "Installing Playwright Chromium..."
  # Use NODE_OPTIONS to give the extraction process enough memory, preventing OOM hangs
  NODE_OPTIONS="--max-old-space-size=4096" npx playwright install chromium
fi

# ── Build API TypeScript ──────────────────────────────────────────────────────
echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
