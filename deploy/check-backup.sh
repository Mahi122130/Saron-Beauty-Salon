#!/usr/bin/env bash
# Opens a real backup in a database of its own, shows what is in it, and removes everything again.
#   bash deploy/check-backup.sh saron-20270101T230000Z.tar.age private-key.txt
set -euo pipefail
file="${1:?which backup file?}" key="${2:?which private key file?}"
[ -f "$file" ] && [ -f "$key" ] || { echo "One of the two files does not exist." >&2; exit 1; }
name=saron-check-$$
docker build --quiet -t saron-backup "$(dirname "$0")/backup" > /dev/null
finish() { docker rm -fv "$name" > /dev/null 2>&1 || true; }
trap finish EXIT
# No network at all: these are real people's details.
docker run -d --name "$name" --network none --tmpfs /data/uploads -e POSTGRES_USER=saron -e POSTGRES_DB=saron -e POSTGRES_HOST_AUTH_METHOD=trust \
  --user root saron-backup docker-entrypoint.sh postgres > /dev/null
inside() { MSYS_NO_PATHCONV=1 docker exec -i -e PGHOST=127.0.0.1 -e PGUSER=saron -e PGDATABASE=saron "$name" "$@"; }
for _ in $(seq 60); do inside pg_isready -q && break; sleep 1; done
inside sh -c "cat > '/backups/$(basename "$file")'" < "$file"
inside restore.sh "$(basename "$file")" < "$key"
inside psql -X -P footer=off -c "SELECT (SELECT count(*) FROM \"Booking\") AS visits, (SELECT max(\"createdAt\") FROM \"Booking\") AS \"last booked\", (SELECT count(*) FROM \"Client\") AS clients, (SELECT count(*) FROM \"Payment\") AS payments, (SELECT count(*) FROM \"MediaAsset\") AS photos"
echo "photo files: $(inside sh -c 'ls /data/uploads | wc -l')"
echo "This backup can be restored. Compare the numbers with the admin."
