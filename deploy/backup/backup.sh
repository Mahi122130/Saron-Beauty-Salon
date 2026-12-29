#!/bin/sh
# Database and photos in one encrypted file, here and at another place. Only the owner's private key opens it, and
# that key is never on this server.
set -eu
set -o pipefail
umask 077
: "${BACKUP_PUBLIC_KEY:?is missing}" "${BACKUP_REMOTE:?is missing: a backup on the same server is not a backup}"
keep="${BACKUP_KEEP_DAYS:-30}" # the Privacy page says 30
exec 9>/backups/.lock
flock -n 9 || { echo "another backup is running" >&2; exit 1; }
rm -rf /tmp/saron-backup.* /backups/.saron-*
work=$(mktemp -d /tmp/saron-backup.XXXXXX)
trap 'rm -rf "$work" /backups/.saron-*' EXIT
name="saron-$(date -u +%Y%m%dT%H%M%SZ).tar.age"

pg_dump --format=custom --no-owner --file="$work/database.dump"
tar -C /data/uploads -cf "$work/uploads.tar" . # after the database, so that every photo it names is in it
(cd "$work" && sha256sum database.dump uploads.tar > SHA256SUMS)
tar -C "$work" -cf - . | age -r "$BACKUP_PUBLIC_KEY" -o "/backups/.$name"
mv "/backups/.$name" "/backups/$name"

rclone copyto "/backups/$name" "$BACKUP_REMOTE/$name"
# Compares what arrived with what was sent.
rclone check /backups "$BACKUP_REMOTE" --include "/$name" --one-way
psql -Xqc 'UPDATE "DatabaseInfo" SET "lastBackupAt" = now()'

# Only now, so that old backups stay for as long as new ones fail.
find /backups -name 'saron-*.tar.age' -mtime "+$keep" -delete
rclone delete "$BACKUP_REMOTE" --min-age "${keep}d" --include '/saron-*.tar.age'
echo "backup made: $name ($(stat -c %s "/backups/$name") bytes)"
