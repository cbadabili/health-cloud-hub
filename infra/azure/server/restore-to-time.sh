#!/usr/bin/env bash
# Rebuild the database as it was at a chosen moment, in a separate container.
#
# The live database is never touched. The copy starts on 127.0.0.1:${RESTORE_PORT:-55433}
# and stays running so it can be checked (or data copied back from it) before
# anyone decides to replace the live database. That replacement is a manual,
# founder-approved step: see "Point-in-time recovery" in infra/azure/README.md.
#
# Usage: restore-to-time.sh "<time>" [--from-azure]
#   <time>        e.g. "2026-12-11 14:05:00+02" (always give the UTC offset)
#   --from-azure  download the base backup and WAL from Blob storage instead of
#                 using the local copies (use when the server's disk was lost)
#   restore-to-time.sh --stop   remove the restored copy
#
# Settings: STACK_DIR, ENV_NAME, STORAGE_ACCOUNT, PITR_DIR (as in pitr.sh);
#   RESTORE_DIR (default: <PITR_DIR>/restore), RESTORE_PORT (default 55433),
#   DB_IMAGE (default: the image the live db service uses).
set -euo pipefail

TARGET=${1:-}
SOURCE=${2:-local}
STACK_DIR=${STACK_DIR:?STACK_DIR is required}
ENV_NAME=${ENV_NAME:?ENV_NAME is required}
PITR_DIR=${PITR_DIR:-$STACK_DIR/volumes/pitr}
RESTORE_DIR=${RESTORE_DIR:-$PITR_DIR/restore}
RESTORE_PORT=${RESTORE_PORT:-55433}
NAME=clinithetics-restore-$ENV_NAME
CONTAINER=db-backups

if [ "$TARGET" = --stop ]; then
  docker rm -f "$NAME" > /dev/null 2>&1 || true
  rm -rf "$RESTORE_DIR"
  echo "Restored copy removed."
  exit 0
fi
[ -n "$TARGET" ] || { sed -n '2,19p' "$0"; exit 1; }
# Postgres must be able to read the time; it is checked again by recovery itself.
target_epoch=$(date -d "$TARGET" +%s 2>/dev/null) || { echo "Can't read the time \"$TARGET\". Use e.g. \"2026-12-11 14:05:00+02\"." >&2; exit 1; }
[ "$target_epoch" -le "$(date +%s)" ] || { echo "That time is in the future." >&2; exit 1; }
target_utc=$(date -u -d "@$target_epoch" '+%Y-%m-%d %H:%M:%S+00')
started=$(date +%s)

cd "$STACK_DIR"
live_db=$(docker compose ps -q db 2>/dev/null || true)
DB_IMAGE=${DB_IMAGE:-$( [ -n "$live_db" ] && docker inspect --format '{{.Config.Image}}' "$live_db" )}
[ -n "$DB_IMAGE" ] || { echo "Can't tell which database image the stack uses; set DB_IMAGE." >&2; exit 1; }
docker rm -f "$NAME" > /dev/null 2>&1 || true
rm -rf "$RESTORE_DIR"
mkdir -p "$RESTORE_DIR/data" "$RESTORE_DIR/config" "$RESTORE_DIR/wal"
chmod 700 "$RESTORE_DIR"

# 1. The newest base backup that finished before the target time ----------------
# Folder names are the UTC start time (20261211T013000Z); the backup is usable
# for any target after the moment it ended, so pick by start and let recovery
# refuse a target that falls inside the backup itself.
stamp_epoch() { local s=$1; date -u -d "${s:0:4}-${s:4:2}-${s:6:2} ${s:9:2}:${s:11:2}:${s:13:2}" +%s; }
pick_base() { # reads stamps on stdin, prints the newest before the target
  local best=""
  while IFS= read -r s; do
    [[ $s =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || continue
    [ "$(stamp_epoch "$s")" -lt "$target_epoch" ] && best=$s
  done < <(sort)
  echo "$best"
}

if [ "$SOURCE" = --from-azure ]; then
  if [ -z "${AZURE_STORAGE_CONNECTION_STRING:-}" ]; then
    az account show > /dev/null 2>&1 || az login --identity --output none
    auth=(--auth-mode login --account-name "${STORAGE_ACCOUNT:?STORAGE_ACCOUNT is required}")
  else
    auth=()
  fi
  base=$(az storage blob list "${auth[@]}" --only-show-errors --container-name "$CONTAINER" --prefix "$ENV_NAME/base/" \
           --query "[?ends_with(name, '/backup_label')].name" --output tsv | awk -F/ '{print $3}' | pick_base)
  [ -n "$base" ] || { echo "No base backup in Azure from before $TARGET." >&2; exit 1; }
  src=$RESTORE_DIR/download
  mkdir -p "$src"
  for f in data.tar.gz backup_label config.tar.gz SHA256SUMS; do
    az storage blob download "${auth[@]}" --only-show-errors --output none \
      --container-name "$CONTAINER" --name "$ENV_NAME/base/$base/$f" --file "$src/$f"
  done
  echo "Downloading WAL files"
  az storage blob download-batch "${auth[@]}" --only-show-errors --output none \
    --source "$CONTAINER" --pattern "$ENV_NAME/wal/*" --destination "$RESTORE_DIR/wal-download"
  find "$RESTORE_DIR/wal-download" -type f -exec mv -t "$RESTORE_DIR/wal" {} +
  rm -rf "$RESTORE_DIR/wal-download"
else
  base=$(find "$PITR_DIR/base" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' 2>/dev/null | pick_base)
  [ -n "$base" ] || { echo "No local base backup from before $TARGET. Try --from-azure." >&2; exit 1; }
  src=$PITR_DIR/base/$base
  # A copy, so the restore can never write into the live archive.
  cp -p "$PITR_DIR"/wal/* "$RESTORE_DIR/wal/" 2>/dev/null || true
fi
(cd "$src" && sha256sum --quiet -c SHA256SUMS) || { echo "Base backup $base is damaged (checksum mismatch)." >&2; exit 1; }
echo "Using base backup $base"

# 2. Unpack and configure recovery ------------------------------------------------
tar -C "$RESTORE_DIR/data" -xzf "$src/data.tar.gz"
cp "$src/backup_label" "$RESTORE_DIR/data/backup_label"
tar -C "$RESTORE_DIR/config" -xzf "$src/config.tar.gz"
mkdir -p "$RESTORE_DIR/data/pg_wal"
touch "$RESTORE_DIR/data/recovery.signal"
# Owner must match the postgres user inside the image.
pg_uid=$(docker run --rm --entrypoint id "$DB_IMAGE" -u postgres)
pg_gid=$(docker run --rm --entrypoint id "$DB_IMAGE" -g postgres)
chown -R "$pg_uid:$pg_gid" "$RESTORE_DIR/data" "$RESTORE_DIR/config" "$RESTORE_DIR/wal"
chmod 700 "$RESTORE_DIR/data"

# 3. Start the copy and wait for it to reach the target ----------------------------
# Recovery stops just before the first transaction committed after the target
# time, then opens the database for reading and writing (it is a separate copy).
password=$(grep -E '^POSTGRES_PASSWORD=' "$STACK_DIR/.env" 2>/dev/null | cut -d= -f2- || true)
# Supabase's image keeps its settings (extensions to preload, etc.) outside the data folder.
if docker run --rm --entrypoint test "$DB_IMAGE" -f /etc/postgresql/postgresql.conf; then
  config_args=(-c config_file=/etc/postgresql/postgresql.conf)
else
  config_args=()
fi
start_copy() { # start_copy [recovery target args...]
  docker rm -f "$NAME" > /dev/null 2>&1 || true
  docker run -d --name "$NAME" -p "127.0.0.1:$RESTORE_PORT:5432" \
    -e POSTGRES_PASSWORD="${password:-restore}" \
    -v "$RESTORE_DIR/data:/var/lib/postgresql/data" \
    -v "$RESTORE_DIR/config:/etc/postgresql-custom" \
    -v "$RESTORE_DIR/wal:/wal-archive:ro" \
    "$DB_IMAGE" postgres "${config_args[@]}" \
    -c archive_mode=off \
    -c "restore_command=cp /wal-archive/%f %p" \
    "$@" > /dev/null
}
# Recovery stops just before the first transaction committed after the target
# time, then opens the database for reading and writing (it is a separate copy).
start_copy -c "recovery_target_time=$target_utc" -c recovery_target_action=promote
stopped_at=""

echo "Replaying changes up to $target_utc …"
user=${RESTORE_USER:-supabase_admin}
state=""
for _ in $(seq 1 720); do
  state=$(docker exec "$NAME" psql -U "$user" -d postgres -X -At -c "SELECT pg_is_in_recovery()" 2>/dev/null || true)
  [ "$state" = f ] && break
  if ! docker ps -q --filter "name=^$NAME$" | grep -q .; then
    if docker logs "$NAME" 2>&1 | grep -q 'before configured recovery target was reached' && [ -z "$stopped_at" ]; then
      # Nothing was committed after the target time (or it hasn't been archived
      # yet), so the newest archived state is the state at that time.
      stopped_at="the last archived change (nothing was committed between it and the target time)"
      start_copy -c recovery_target_action=promote
      continue
    fi
    echo "The restored database stopped. Its log:" >&2
    docker logs --tail 40 "$NAME" >&2
    exit 1
  fi
  sleep 5
done
[ "$state" = f ] || { echo "Recovery did not finish within an hour; see: docker logs $NAME" >&2; exit 1; }

q() { docker exec "$NAME" psql -U "$user" -d postgres -X -At -c "$1"; }
reached=${stopped_at:-$(docker logs "$NAME" 2>&1 | grep -Eo 'recovery stopping (before|after) commit of transaction [0-9]+, time [^"]+' | tail -n1 || true)}
echo
echo "Restored copy is running on 127.0.0.1:$RESTORE_PORT (container $NAME)."
echo "  Base backup:    $base"
echo "  Target time:    $target_utc"
echo "  Stopped at:     ${reached:-the end of the archived WAL}"
if [ "$(q "SELECT to_regclass('public.audit_events') IS NOT NULL")" = t ]; then
  echo "  Last audit row: $(q "SELECT coalesce(max(created_at)::text, 'none') FROM public.audit_events")"
  echo "  Patients:       $(q "SELECT count(*) FROM public.patients")"
  echo "  Appointments:   $(q "SELECT count(*) FROM public.appointments")"
fi
echo "  Took:           $(( $(date +%s) - started ))s"
echo
echo "Check it:      docker exec -it $NAME psql -U $user -d postgres"
echo "Remove it:     STACK_DIR=$STACK_DIR ENV_NAME=$ENV_NAME bash $0 --stop"
