#!/usr/bin/env bash
# exit on error
set -o errexit

echo "Installing npm dependencies (postinstall runs prisma generate)..."
npm install

# Use system Chromium on Render's Ubuntu instance instead of downloading
# Playwright's 170MB bundled binary (which OOMs the build VM).
echo "Installing system Chromium..."
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
apt-get install -y --no-install-recommends chromium-browser 2>/dev/null \
  || apt-get install -y --no-install-recommends chromium 2>/dev/null \
  || echo "[warn] apt-get chromium not available; will use PLAYWRIGHT_BROWSERS_PATH at runtime."

echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
