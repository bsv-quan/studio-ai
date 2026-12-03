#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> 1. Preparing directories..."
mkdir -p logs server/storage/uploads server/storage/outputs

echo "==> 2. Setting up Python backend (.venv)..."
if [ ! -d "server/.venv" ]; then
  python3 -m venv server/.venv
fi
server/.venv/bin/pip install --upgrade pip
server/.venv/bin/pip install -r server/requirements.txt

echo "==> 3. Installing & building Next.js frontend..."
cd "$ROOT_DIR/web"
npm ci
npm run build

echo "==> 4. Starting / Reloading apps with PM2..."
cd "$ROOT_DIR"
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

echo "==> Done! Check status with: pm2 status"
