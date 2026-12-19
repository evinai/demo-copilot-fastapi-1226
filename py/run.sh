#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi

if [ -f ../.venv/bin/activate ]; then
  . ../.venv/bin/activate
elif [ -f .venv/bin/activate ]; then
  . .venv/bin/activate
fi

exec uvicorn app.main:app --reload --port "${PORT:-3000}"
