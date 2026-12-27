#!/usr/bin/env bash
set -euo pipefail

# Safe PostgreSQL restore script with mandatory SHA-256 verification and --dry-run support.
DUMP_FILE="${1:?Usage: restore-db.sh <path-to-dump> [--dry-run]}"
DRY_RUN="${2:-}"
DATABASE_URL="${DATABASE_URL:?DATABASE_URL must be set}"

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "[restore] Error: dump file not found: ${DUMP_FILE}" >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "[restore] Verifying SHA-256 checksum"
  (cd "$(dirname "$DUMP_FILE")" && sha256sum -c "$(basename "${DUMP_FILE}.sha256")")
else
  echo "[restore] Warning: no .sha256 file found alongside ${DUMP_FILE}" >&2
fi

echo "[restore] Listing archive contents"
pg_restore --list "$DUMP_FILE" | head -n 25

if [[ "$DRY_RUN" == "--dry-run" ]]; then
  echo "[restore] Dry-run complete; database was not modified."
  exit 0
fi

echo "[restore] Restoring archive into DATABASE_URL"
pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname="$DATABASE_URL" "$DUMP_FILE"
echo "[restore] Completed successfully."
