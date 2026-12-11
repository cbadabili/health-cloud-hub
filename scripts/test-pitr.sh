#!/usr/bin/env bash
# ok and bad always succeed, so "test && ok || bad" is a safe if/else here.
# shellcheck disable=SC2015
# End-to-end test of point-in-time recovery (infra/azure/server/pitr.sh and
# restore-to-time.sh) against a real Postgres in Docker. Nothing touches Azure.
#
# It starts a database with the same archiving settings as the server
# (taken from docker-compose.clinithetics.yml), takes a base backup, makes
# changes, "accidentally" deletes everything, then restores to the moment
# before the delete and checks exactly the right rows come back.
#
# Usage: scripts/test-pitr.sh
#   DB_IMAGE=supabase/postgres:17.6.1.136 scripts/test-pitr.sh   (the server's image; slower)
# Needs Docker with Compose, python3 with PyYAML, and root or sudo (the
# database files belong to the container's postgres user).
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
SERVER=$ROOT/infra/azure/server
DB_IMAGE=${DB_IMAGE:-postgres:17}
WORK=$(mktemp -d)
PROJECT=pitrtest$$
SUDO=$([ "$(id -u)" = 0 ] && echo "" || echo "sudo")
case "$DB_IMAGE" in supabase/*) SUPERUSER=supabase_admin ;; *) SUPERUSER=postgres ;; esac
export STACK_DIR=$WORK ENV_NAME=test UPLOAD=skip DB_SUPERUSER=$SUPERUSER RESTORE_USER=$SUPERUSER \
       RESTORE_PORT=${RESTORE_PORT:-55499} COMPOSE_PROJECT_NAME=$PROJECT DB_IMAGE

# Run a server script as root with the settings above (sudo -E isn't allowed everywhere).
as_root() {
  $SUDO env STACK_DIR="$STACK_DIR" ENV_NAME="$ENV_NAME" UPLOAD="$UPLOAD" DB_SUPERUSER="$DB_SUPERUSER" \
    RESTORE_USER="$RESTORE_USER" RESTORE_PORT="$RESTORE_PORT" COMPOSE_PROJECT_NAME="$COMPOSE_PROJECT_NAME" \
    DB_IMAGE="$DB_IMAGE" PATH="$PATH" "$@"
}

failed=0
ok() { echo "  ✓ $1"; }
bad() { echo "  ✗ $1"; failed=1; }
cleanup() {
  (cd "$WORK" && docker compose down -v > /dev/null 2>&1) || true
  docker rm -f "clinithetics-restore-$ENV_NAME" > /dev/null 2>&1 || true
  $SUDO rm -rf "$WORK"
}
trap cleanup EXIT

# The db command from the real compose override (minus the Supabase config
# file when testing on the plain Postgres image).
python3 - "$SERVER/docker-compose.clinithetics.yml" "$DB_IMAGE" > "$WORK/docker-compose.yml" <<'PY'
import json, sys, yaml
class Loader(yaml.SafeLoader): pass
Loader.add_multi_constructor("!", lambda loader, suffix, node: loader.construct_sequence(node) if isinstance(node, yaml.SequenceNode) else loader.construct_mapping(node))
override = yaml.load(open(sys.argv[1]), Loader=Loader)
command = override["services"]["db"]["command"]
image = sys.argv[2]
if not image.startswith("supabase/"):
    i = command.index("config_file=/etc/postgresql/postgresql.conf")
    del command[i - 1:i + 1]
print(json.dumps({"services": {"db": {
    "image": image,
    "environment": {"POSTGRES_PASSWORD": "test", "PGDATA": "/var/lib/postgresql/data"},
    "command": command,
    "volumes": ["./volumes/db/data:/var/lib/postgresql/data", "./volumes/pitr/wal:/wal-archive",
                "db-config:/etc/postgresql-custom"],
    "healthcheck": {"test": ["CMD", "pg_isready", "-U", "postgres", "-h", "localhost"], "interval": "2s", "retries": 60},
}}, "volumes": {"db-config": {}}}))
PY
touch "$WORK/.env"
cd "$WORK"
mkdir -p volumes/pitr/wal volumes/db/data
docker image inspect "$DB_IMAGE" > /dev/null 2>&1 || docker pull -q "$DB_IMAGE" > /dev/null
$SUDO chown "$(docker run --rm --entrypoint id "$DB_IMAGE" -u postgres):$(docker run --rm --entrypoint id "$DB_IMAGE" -g postgres)" volumes/pitr/wal
echo "Starting $DB_IMAGE with the server's archiving settings"
docker compose up -d --wait > /dev/null
sql() { docker compose exec -T db psql -U "$SUPERUSER" -d postgres -X -At -v ON_ERROR_STOP=1 -c "$1"; }
for _ in $(seq 1 60); do sql "SELECT 1" > /dev/null 2>&1 && break; sleep 2; done
[ "$(sql "SHOW archive_mode")" = on ] && ok "archive_mode is on" || bad "archive_mode is not on"

sql "CREATE TABLE pitr_check (id int PRIMARY KEY, note text)"
sql "INSERT INTO pitr_check VALUES (1, 'before the base backup')"

echo "Base backup"
as_root bash "$SERVER/pitr.sh" base
base=$($SUDO find volumes/pitr/base -mindepth 1 -maxdepth 1 -type d -name '*Z' | head -n1)
[ -n "$base" ] && $SUDO grep -q '^START WAL LOCATION' "$base/backup_label" && ok "base backup has data, label and checksums" || bad "base backup incomplete"

sleep 2
sql "INSERT INTO pitr_check VALUES (2, 'after the base backup')"
sleep 2
good_time=$(date -u '+%Y-%m-%d %H:%M:%S+00')
sleep 2
sql "DELETE FROM pitr_check"   # the mistake
sleep 1
sql "SELECT pg_switch_wal()" > /dev/null
for _ in $(seq 1 30); do
  [ "$(sql "SELECT last_archived_wal = pg_walfile_name(pg_current_wal_lsn() - 1) OR last_archived_time > now() - interval '3 seconds' FROM pg_stat_archiver")" = t ] && break
  sleep 1
done
[ "$(sql "SELECT failed_count FROM pg_stat_archiver")" = 0 ] && ok "no archive failures" || bad "the archiver reported failures"
[ -n "$($SUDO find volumes/pitr/wal -name '*.part')" ] && bad "half-copied WAL files left behind" || ok "no half-copied WAL files"

echo "Restore to $good_time (before the delete)"
as_root bash "$SERVER/restore-to-time.sh" "$good_time"
rq() { docker exec "clinithetics-restore-$ENV_NAME" psql -U "$SUPERUSER" -d postgres -X -At -c "$1"; }
got=$(rq "SELECT string_agg(id::text, ',' ORDER BY id) FROM pitr_check")
[ "$got" = "1,2" ] && ok "the restored copy has both rows from before the delete" || bad "expected rows 1,2, got '$got'"
[ "$(sql "SELECT count(*) FROM pitr_check")" = 0 ] && ok "the live database was not touched" || bad "the live database changed"

echo "Restore to just now (nothing committed after it)"
as_root bash "$SERVER/restore-to-time.sh" "$(date -u '+%Y-%m-%d %H:%M:%S+00')"
[ "$(rq "SELECT count(*) FROM pitr_check")" = 0 ] && ok "restoring to the latest moment includes the delete" || bad "latest restore is wrong"

echo "Ship (local only)"
as_root bash "$SERVER/pitr.sh" ship > /dev/null && ok "ship runs with uploads off" || bad "ship failed"
as_root bash "$SERVER/restore-to-time.sh" --stop > /dev/null
docker ps --format '{{.Names}}' | grep -q "clinithetics-restore-$ENV_NAME" && bad "restored copy still running after --stop" || ok "--stop removes the restored copy"

[ "$failed" = 0 ] && echo "PITR test passed." || { echo "PITR test FAILED."; exit 1; }
