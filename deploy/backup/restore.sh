#!/bin/sh
# Puts a backup into an EMPTY database and an EMPTY photo folder. The private key comes in through standard input:
#   docker compose run --rm -T restore saron-20270101T230000Z.tar.age < private-key.txt
set -eu
set -o pipefail
umask 077
name="${1:?give the name of a backup, such as saron-20270101T230000Z.tar.age}"
work=$(mktemp -d /tmp/saron-restore.XXXXXX)
trap 'rm -rf "$work"' EXIT

[ "$(psql -XAtqc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")" = 0 ] || { echo "This database is not empty. Nothing was changed." >&2; exit 1; }
[ -z "$(ls -A /data/uploads)" ] || { echo "The photo folder is not empty. Nothing was changed." >&2; exit 1; }
file="/backups/$name"
if [ ! -f "$file" ]; then
  echo "not on this server, fetching it from $BACKUP_REMOTE"
  file="$work/$name"
  rclone copyto "$BACKUP_REMOTE/$name" "$file"
fi
mkdir "$work/open"
age -d -i - "$file" | tar -C "$work/open" -xf -
(cd "$work/open" && sha256sum -c SHA256SUMS)
pg_restore --no-owner --exit-on-error --single-transaction --dbname="$PGDATABASE" "$work/open/database.dump"
tar -C /data/uploads -xf "$work/open/uploads.tar" --no-same-owner
chown -R 1000:1000 /data/uploads # the user of the website
echo "restored $name"
