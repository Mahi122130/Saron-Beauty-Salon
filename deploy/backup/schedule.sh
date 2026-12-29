#!/bin/sh
# Makes one backup each night at BACKUP_HOUR (UTC). Looks every ten minutes whether tonight's is there, so one that
# failed, or a night when the server was off, is made up for.
set -u
trap 'exit 0' TERM INT
while true; do
  due=$(psql -XAtqc "SELECT coalesce(\"lastBackupAt\" < date_trunc('day', now() AT TIME ZONE 'UTC' - make_interval(hours => ${BACKUP_HOUR:-23})) AT TIME ZONE 'UTC' + make_interval(hours => ${BACKUP_HOUR:-23}), true) FROM \"DatabaseInfo\"" 2>/dev/null)
  if [ "$due" = t ]; then backup.sh || echo "backup FAILED, trying again in ten minutes" >&2; fi
  sleep 600 & wait $!
done
