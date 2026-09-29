#!/bin/bash
# Cloud (Claude Code on the web) sessions start from a fresh clone with no
# node_modules, so `npm run build` (tsc) fails until deps are installed.
# Puppeteer's bundled Chromium download is skipped: the container already has
# Chromium + Playwright (dev/bp-fixture uses them), and the download is large.
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"
PUPPETEER_SKIP_DOWNLOAD=1 npm install --no-audit --no-fund
