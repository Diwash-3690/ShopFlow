#!/usr/bin/env bash
set -euo pipefail

# Automated rollback script supporting Render, Docker Compose, and Vercel deployments.
TARGET="${1:-render}"
PREV_REF="${2:-${LAST_KNOWN_GOOD_REF:-}}"

echo "[rollback] Triggered rollback for target=${TARGET} ref=${PREV_REF:-previous}"

case "$TARGET" in
  render)
    : "${RENDER_API_KEY:?RENDER_API_KEY required}"
    : "${RENDER_SERVICE_ID:?RENDER_SERVICE_ID required}"
    if [[ -z "$PREV_REF" ]]; then
      echo "[rollback] Fetching last live Render deploy..."
      PREV_REF="$(curl -fsSL \
        -H "Authorization: Bearer ${RENDER_API_KEY}" \
        "https://api.render.com/v1/services/${RENDER_SERVICE_ID}/deploys?limit=5" \
        | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); const live = d.filter(x => x.deploy?.status === 'live'); console.log(live[1]?.deploy?.id || live[0]?.deploy?.id || '');")"
    fi
    if [[ -z "$PREV_REF" ]]; then
      echo "[rollback] No previous live deploy ID found." >&2
      exit 1
    fi
    curl -fsSL -X POST \
      -H "Authorization: Bearer ${RENDER_API_KEY}" \
      "https://api.render.com/v1/services/${RENDER_SERVICE_ID}/deploys/${PREV_REF}/rollback"
    echo "[rollback] Render rolled back to deploy ${PREV_REF}"
    ;;

  docker)
    : "${PREV_REF:?Previous Docker image tag required as arg 2}"
    export SHOPFLOW_API_IMAGE="$PREV_REF"
    echo "[rollback] Redeploying Docker API image ${SHOPFLOW_API_IMAGE}"
    docker compose pull api || true
    docker compose up -d --no-deps --scale api=3 api
    ;;

  vercel)
    : "${VERCEL_TOKEN:?VERCEL_TOKEN required}"
    npx --yes vercel@latest rollback --yes --token="$VERCEL_TOKEN"
    echo "[rollback] Vercel production rolled back to previous healthy deployment"
    ;;

  *)
    echo "[rollback] Unsupported target '${TARGET}'. Use render | docker | vercel." >&2
    exit 1
    ;;
esac
