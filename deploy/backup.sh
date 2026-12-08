#!/usr/bin/env bash
# Daily MongoDB backup. Cron example (03:30 every day):
#   30 3 * * * /path/to/person-website/deploy/backup.sh >> /var/log/personal-archive-backup.log 2>&1
# Download /var/backups/personal-archive to your own computer regularly: a backup on the same server is not enough.
set -euo pipefail

BACKUP_DIR=/var/backups/personal-archive
KEEP_DAYS=14
CONTAINER=personal-archive-mongo
ENV_FILE="$(cd "$(dirname "$0")" && pwd)/mongo.env"

set -a
# shellcheck source=/dev/null
. "$ENV_FILE"
set +a

name="personal_archive-$(date +%Y%m%d-%H%M%S).archive.gz"
docker exec "$CONTAINER" mongodump \
  --username "$MONGO_ROOT_USER" --password "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin \
  --db personal_archive --gzip --archive="/backup/$name"

find "$BACKUP_DIR" -name 'personal_archive-*.archive.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') saved $BACKUP_DIR/$name"
