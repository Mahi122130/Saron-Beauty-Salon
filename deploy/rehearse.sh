#!/usr/bin/env bash
# Practises the worst day on this computer, with invented data: starts the live website, backs it up, destroys it,
# restores it, and compares every row and photo. Uses its own names and ports, and removes everything afterwards.
#   bash deploy/rehearse.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"
PROJECT=saron-rehearsal HTTPS_PORT=18443 HTTP_PORT=18080
BASE="https://localhost:$HTTPS_PORT"
work=$(mktemp -d "${TMPDIR:-/tmp}/saron-rehearsal.XXXXXX")
say() { printf '\n== %s\n' "$*"; }
fail() { echo "FAILED: $*" >&2; exit 1; }
same() { [ "$2" = "$3" ] && echo "ok  $1" || fail "$1: expected '$3', got '$2'"; }

secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
# Set here instead of in files, so that a real deploy/.env is neither read nor changed.
export HTTPS_PORT HTTP_PORT SITE_ADDRESS=localhost APP_URL="$BASE" PAYMENT_MODE=disabled CHAPA_SECRET_KEY= CHAPA_WEBHOOK_SECRET= \
  SMTP_HOST=mail SMTP_PORT=1025 SMTP_SECURE=false SMTP_USER= SMTP_PASSWORD= MAIL_FROM="Rehearsal <no-reply@example.com>"
DATABASE_PASSWORD=$(secret) BETTER_AUTH_SECRET=$(secret) JOB_SECRET=$(secret)
export DATABASE_PASSWORD BETTER_AUTH_SECRET JOB_SECRET
sed '/env_file: backup.env/d' compose.yaml > .rehearsal-compose.yaml
: > .rehearsal-env
dc() { docker compose -p "$PROJECT" --env-file .rehearsal-env -f .rehearsal-compose.yaml -f rehearsal.yaml -f "$override" "$@"; }
override=rehearsal.yaml
finish() {
  status=$?
  [ $status = 0 ] || dc logs --tail 40 2>/dev/null || true
  dc --profile restore down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$work" .rehearsal-compose.yaml .rehearsal-key.yaml .rehearsal-env
  exit $status
}
trap finish EXIT
sql() { dc exec -T db psql -U saron -d saron -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
web() { curl -sk --max-time 20 "$@"; }
# The page itself is dropped here and not with -o /dev/null, which curl on Windows cannot open.
status() { web -w '\n%{http_code}' "$@" | tail -n 1; }
# The proxy counts as started before it has its certificate. Any answer will do here; the checks look at what it says.
ready() { for _ in $(seq 60); do web "$BASE/api/health" > /dev/null && return; sleep 1; done; fail "the proxy does not answer"; }

say "Building"
dc --profile restore build --quiet
dc run --rm --no-deps -T backup age-keygen > "$work/key" 2> /dev/null
cat > .rehearsal-key.yaml <<Y
services:
  backup: { environment: &settings { BACKUP_PUBLIC_KEY: "$(sed -n 's/^# public key: //p' "$work/key" | tr -d '\r')", BACKUP_REMOTE: /offsite } }
  restore: { environment: *settings }
Y
override=.rehearsal-key.yaml
dc run --rm --no-deps -T --user root --entrypoint chown restore postgres:postgres /offsite

say "First start on an empty server"
dc up -d --wait --quiet-pull proxy jobs backup
ready
same "home page" "$(status "$BASE/en")" 200
same "http leads to https" "$(status "http://localhost:$HTTP_PORT/en")" 308
headers=$(web -I "$BASE/en" | tr -d '\r' | tr 'A-Z' 'a-z')
for h in strict-transport-security content-security-policy x-content-type-options; do grep -q "^$h:" <<< "$headers" || fail "no $h header"; done
echo "ok  security headers"
same "jobs are closed from outside" "$(status -X POST "$BASE/api/jobs")" 404
same "sign-in library is closed" "$(status -X POST -H 'Content-Type: application/json' -d '{}' "$BASE/api/auth/sign-in/email")" 404
same "test payments are off" "$(status -X POST "$BASE/api/webhooks/mock-chapa")" 404
same "no sample accounts" "$(sql "SELECT count(*) FROM \"User\"")" 0
dc run --rm -T -e ADMIN_EMAIL=owner@salon.test -e ADMIN_NAME=Owner -e ADMIN_PASSWORD="$(secret)" migrate npm run -s admin:create
same "database is out of reach" "$(docker port "$(dc ps -q db)" | wc -l | tr -d ' ')" 0
same "website is not root" "$(dc exec -T app id -u | tr -d '\r')" 1000
dc exec -T app sh -c 'touch server.js 2>/dev/null' && fail "the website can change its own code"
sql 'DELETE FROM "RateLimit"'
for ip in 1.1.1.1 2.2.2.2; do web -H "X-Forwarded-For: $ip" "$BASE/en/manage/abc.1.$(printf 'x%.0s' $(seq 43))" > /dev/null; done
same "an invented address does not escape the limits" "$(sql 'SELECT count(*) FROM "RateLimit"')" 1
for _ in $(seq 20); do dc logs jobs | grep -q ' 200 ' && break; sleep 1; done
dc logs jobs | grep -q ' 200 ' || fail "the jobs do not run"
echo "ok  jobs run"

say "Some data, then a backup"
photo=11111111-2222-4333-8444-555555555555.webp
printf 'a photo' | dc exec -T app sh -c "cat > /data/uploads/$photo"
visit() { echo "INSERT INTO \"Booking\" (id, reference, \"clientId\", \"serviceId\", \"stylistId\", \"startsAt\", \"endsAt\", status, \"contactName\", \"contactPhone\", \"serviceNames\", \"priceSantim\", \"durationMin\", locale, \"updatedAt\") SELECT '$1', '$1', 'c1', s.id, t.id, '2030-01-01 09:00+03', '2030-01-01 10:00+03', 'CONFIRMED', 'ሰላም ''Test''', '+251911000001', '{\"en\":\"Braids\"}', 150000, 60, 'am', now() FROM \"Service\" s, \"Stylist\" t ORDER BY s.slug, t.slug LIMIT 1"; }
sql "INSERT INTO \"Client\" (id, name, phone, \"updatedAt\") VALUES ('c1', 'ሰላም', '+251911000001', now()); INSERT INTO \"MediaAsset\" (id, path, width, height) VALUES ('m1', '$photo', 1, 1); $(visit AAAAAAA)"
dc stop app jobs backup >/dev/null 2>&1
fingerprint() {
  for t in $(sql "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'DatabaseInfo' ORDER BY 1" | tr -d '\r'); do
    echo "$t $(sql "SELECT count(*), md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) FROM \"$t\" x" | tr -d '\r')"
  done
  # "true" leaves out brackets that change nothing. A restore drops some of them.
  sql "SELECT conname, md5(pg_get_constraintdef(oid, true)) FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY 1" | tr -d '\r'
  sql "SELECT indexname, md5(indexdef) FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1" | tr -d '\r'
}
fingerprint > "$work/before"
dc run --rm -T backup backup.sh | tee "$work/made"
name=$(sed -n 's/^backup made: \([^ ]*\).*/\1/p' "$work/made" | tr -d '\r')
[ -n "$name" ] || fail "no backup"
same "the time is noted for the admin" "$(sql 'SELECT "lastBackupAt" > now() - interval '"'5 minutes'"' FROM "DatabaseInfo"')" t
same "the backup is encrypted" "$(dc run --rm -T backup head -c 21 "/offsite/$name")" age-encryption.org/v1
if dc run --rm -T restore "$name" < "$work/key" > "$work/refused" 2>&1; then fail "a restore overwrote a database"; fi
grep -q "not empty" "$work/refused" && echo "ok  a restore never overwrites"

say "The server is lost: database, photos and local backups are gone"
dc down >/dev/null 2>&1
docker volume rm "${PROJECT}_database" "${PROJECT}_uploads" "${PROJECT}_backups" >/dev/null
dc run --rm --no-deps -T backup age-keygen > "$work/wrong" 2> /dev/null
if dc run --rm -T restore "$name" < "$work/wrong" >/dev/null 2>&1; then fail "another key opened the backup"; fi
echo "ok  another key does not open it"
dc run --rm -T restore "$name" < "$work/key"
fingerprint > "$work/after"
diff "$work/before" "$work/after" || fail "something is different after the restore"
echo "ok  $(grep -cE '^[A-Za-z_]+ [0-9]' "$work/after") tables, and every rule and index, are the same"
if sql "$(visit BBBBBBB)" > "$work/double" 2>&1; then fail "a double booking was accepted"; fi
grep -q booking_no_overlap "$work/double" && echo "ok  double booking is still impossible"

say "The restored website"
dc up -d --wait proxy jobs
ready
same "home page" "$(status "$BASE/am")" 200
same "photo" "$(web "$BASE/api/media/$photo")" "a photo"
dc stop app >/dev/null 2>&1
same "website down" "$(status "$BASE/en/manage/secret-link")" 502
if dc logs proxy | grep -q secret-link; then fail "the proxy logs private links"; fi
echo "ok  the proxy does not log private links"
say "Everything worked"
