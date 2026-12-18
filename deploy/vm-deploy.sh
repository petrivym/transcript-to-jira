#!/usr/bin/env bash
# Pull bd_deployment, rebuild the UI, and restart the developer-2 API.
# .env is gitignored, so git reset does not remove secrets already on the VM.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BRANCH="${DEPLOY_BRANCH:-bd_deployment}"
SERVICE="${DEPLOY_SERVICE:-transcript-to-jira-dev2}"

cd "$APP_DIR"

if [[ ! -f .env ]]; then
  echo "Missing ${APP_DIR}/.env. Copy .env.example and fill it in before deploying." >&2
  exit 1
fi

git fetch origin "$BRANCH"
git checkout "$BRANCH"
git reset --hard "origin/$BRANCH"

npm ci
npm run build

PORT="$(sed -n 's/^PORT=//p' .env | head -n 1 | tr -d '[:space:]"'"'"'')"
PORT="${PORT:-3102}"

sudo -n systemctl restart "$SERVICE"

health_url="http://127.0.0.1:${PORT}/api/health"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl --fail --silent "$health_url"; then
    echo
    echo "API healthy at ${health_url}"
    exit 0
  fi
  sleep 1
done

echo "API did not become healthy at ${health_url}" >&2
sudo -n systemctl status "$SERVICE" --no-pager || true
exit 1
