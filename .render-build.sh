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

# ── Install Playwright Chromium ────────────────────────────────────────────────
# On Render, container builds run as non-root users. Installing Chromium via
# apt-get is not permitted. Instead, we use Playwright's own CLI tool to download
# and install the Chromium binary locally inside node_modules (persisted via cache).
echo "Checking for existing Playwright Chromium installation..."
export PLAYWRIGHT_BROWSERS_PATH=0

if ls node_modules/playwright-core/.local-browsers/chromium-* 1> /dev/null 2>&1; then
  echo "Chromium is already installed in node_modules. Skipping download!"
else
  echo "Installing Playwright Chromium..."
  npx playwright install chromium
fi

# ── Build API TypeScript ──────────────────────────────────────────────────────
echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
