#!/bin/sh
# Runs on every container start (Render free tier has no shell access, so
# this is the only place migrations can run). `set -e` means any failing
# command aborts the script immediately instead of limping on with a
# stale schema; `alembic upgrade head` also prints its own traceback to
# stdout/stderr, which Render captures in the service's log tab.
set -e

echo "=== Running database migrations (alembic upgrade head) ==="
if ! alembic upgrade head; then
    echo "=== MIGRATION FAILED — refusing to start the API server. ==="
    echo "=== Check the traceback above and your DATABASE_URL. ==="
    exit 1
fi
echo "=== Migrations applied successfully ==="

echo "=== Starting uvicorn ==="
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
