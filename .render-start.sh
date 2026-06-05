#!/usr/bin/env bash
# Render startup script
# Installs Playwright browser + runs DB migrations, then starts the server
set -o errexit

echo "[startup] Installing Playwright Chromium browser..."
export PLAYWRIGHT_BROWSERS_PATH=0
npx playwright install chromium
echo "[startup] Playwright ready."

echo "[startup] Running database migrations..."
cd /opt/render/project/src
npx prisma migrate deploy --schema=packages/db/prisma/schema.prisma
echo "[startup] Migrations complete."

echo "[startup] Starting API server..."
node apps/api/dist/server.js
