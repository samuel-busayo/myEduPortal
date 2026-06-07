#!/usr/bin/env bash
# Render startup script — fast path: only migrations + server start
# Playwright is installed at BUILD time (see .render-build.sh)
set -o errexit

echo "[startup] Running database migrations..."
cd /opt/render/project/src
npx prisma migrate deploy --schema=packages/db/prisma/schema.prisma
echo "[startup] Migrations complete."

echo "[startup] Starting API server..."
node apps/api/dist/server.js
