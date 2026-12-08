#!/usr/bin/env bash
# ComplyProof Agency — Multi-Client Batch Audit Runner (0-Upload Local)
# Usage:
#   COMPLYPROOF_LICENSE_KEY=CMPF-... ./03-batch-scan-clients.sh ./client-repos "Acme GmbH" "Your Practice" ./deliverables
#   (Also accepts Oriancy DevSecOps Quartet universal key: ORIQ-...)
set -euo pipefail

REPOS_DIR="${1:-./client-repos}"
CLIENT_NAME="${2:-Client Corp}"
ORG_NAME="${3:-Advisory Practice}"
OUT_BASE="${4:-./deliverables}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLI_BIN="${COMPLYPROOF_CLI:-${SCRIPT_DIR}/../complyproof-cli.js}"

if [[ ! -f "$CLI_BIN" ]]; then
  echo "Error: complyproof-cli.js not found at $CLI_BIN (set COMPLYPROOF_CLI=/path/to/complyproof-cli.js)" >&2
  exit 1
fi

if [[ ! -d "$REPOS_DIR" ]]; then
  echo "Error: repository parent directory not found: $REPOS_DIR" >&2
  exit 1
fi

mkdir -p "$OUT_BASE"
SCANNED=0

for repo in "$REPOS_DIR"/*/; do
  [[ -d "$repo" ]] || continue
  repo_name="$(basename "$repo")"
  out_dir="${OUT_BASE}/${repo_name}"
  echo "[ComplyProof Agency] Scanning ${repo_name} for ${CLIENT_NAME}..."
  node "$CLI_BIN" "$repo" \
    --pro \
    --client-name "$CLIENT_NAME" \
    --org-name "$ORG_NAME" \
    --out "$out_dir"
  node "$CLI_BIN" --verify-manifest "$out_dir"
  SCANNED=$((SCANNED + 1))
done

echo "[ComplyProof Agency] Completed ${SCANNED} client repository audit(s) in ${OUT_BASE}."
