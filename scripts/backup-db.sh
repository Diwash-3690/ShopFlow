#!/usr/bin/env bash
set -euo pipefail

# Automated compressed PostgreSQL backup with SHA-256 verification, retention pruning, and optional S3 upload.
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DATABASE_URL="${DATABASE_URL:?DATABASE_URL must be set}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/shopflow-${STAMP}.dump"
SUM_FILE="${OUT_FILE}.sha256"
META_FILE="${OUT_FILE}.meta.json"

echo "[backup] Starting compressed pg_dump -> ${OUT_FILE}"
pg_dump --format=custom --compress=9 --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$OUT_FILE"

echo "[backup] Verifying archive readability with pg_restore --list"
pg_restore --list "$OUT_FILE" >/dev/null

echo "[backup] Computing SHA-256 checksum"
sha256sum "$OUT_FILE" > "$SUM_FILE"

SIZE_BYTES="$(wc -c < "$OUT_FILE" | tr -d ' ')"
cat > "$META_FILE" <<EOF
{
  "file": "$(basename "$OUT_FILE")",
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "sizeBytes": ${SIZE_BYTES},
  "sha256": "$(awk '{print $1}' "$SUM_FILE")",
  "format": "pg_dump-custom-z9"
}
EOF

# Optional off-site upload to S3-compatible bucket (AES-256 SSE)
if [[ -n "${BACKUP_S3_BUCKET:-}" ]]; then
  echo "[backup] Uploading encrypted backup to s3://${BACKUP_S3_BUCKET}/shopflow/"
  aws s3 cp "$OUT_FILE" "s3://${BACKUP_S3_BUCKET}/shopflow/$(basename "$OUT_FILE")" --sse AES256
  aws s3 cp "$SUM_FILE" "s3://${BACKUP_S3_BUCKET}/shopflow/$(basename "$SUM_FILE")" --sse AES256
  aws s3 cp "$META_FILE" "s3://${BACKUP_S3_BUCKET}/shopflow/$(basename "$META_FILE")" --sse AES256
fi

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days"
find "$BACKUP_DIR" -type f \( -name 'shopflow-*.dump' -o -name 'shopflow-*.sha256' -o -name 'shopflow-*.meta.json' \) -mtime +"$RETENTION_DAYS" -delete

echo "[backup] Completed successfully: ${OUT_FILE} (${SIZE_BYTES} bytes)"
