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

echo "Installing Chromium manually (bypassing Node.js memory limits)..."
export CHROMIUM_DIR="$PWD/node_modules/.cache/chromium"
export CHROMIUM_EXEC="$CHROMIUM_DIR/chrome-linux64/chrome"

if [ -f "$CHROMIUM_EXEC" ]; then
  echo "Chromium is already installed at $CHROMIUM_EXEC. Skipping download!"
else
  echo "Downloading Chromium directly..."
  mkdir -p "$CHROMIUM_DIR"
  # Using the exact URL from the Playwright 1.50 logs
  wget -q -O /tmp/chrome.zip "https://cdn.playwright.dev/builds/cft/147.0.7727.15/linux64/chrome-linux64.zip"
  
  echo "Extracting Chromium (using system unzip to avoid Node OOM)..."
  unzip -q /tmp/chrome.zip -d "$CHROMIUM_DIR"
  rm /tmp/chrome.zip
  echo "Chromium installed successfully!"
fi

# ── Build API TypeScript ──────────────────────────────────────────────────────
echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
