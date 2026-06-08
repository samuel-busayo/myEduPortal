#!/usr/bin/env bash
# exit on error
set -o errexit

# Prevent Playwright's postinstall hook from trying to download its own
# 170MB Chromium binary — we install Google Chrome Stable below instead.
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

echo "Installing npm dependencies (postinstall runs prisma generate)..."
npm install

# ── Install Google Chrome Stable ─────────────────────────────────────────────
# Render runs Ubuntu. The 'chromium'/'chromium-browser' apt packages are
# Snap wrappers on Ubuntu 22.04 and cannot be installed in container builds.
# Google Chrome Stable is a proper .deb that works in any Debian/Ubuntu env.
echo "Installing Google Chrome Stable..."
wget -q -O /tmp/google-chrome.deb \
  https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
apt-get install -y --no-install-recommends /tmp/google-chrome.deb
rm -f /tmp/google-chrome.deb
echo "Google Chrome installed at: $(which google-chrome-stable || which google-chrome)"

# ── Build API TypeScript ──────────────────────────────────────────────────────
echo "Building API TypeScript..."
cd apps/api && npm run build

echo "Build complete! (migrations handled at startup)"
