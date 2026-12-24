#!/usr/bin/env bash
set -euo pipefail
BACKUP_FILE="tripsphere_backup_$(date +%Y%m%d_%H%M%S).sql"
pg_dump "${DATABASE_URL}" > "${BACKUP_FILE}"
echo "Backup written to ${BACKUP_FILE}"
