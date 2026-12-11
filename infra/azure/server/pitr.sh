#!/usr/bin/env bash
# Point-in-time recovery: base backups and the write-ahead log (WAL), shipped to Azure Blob.
#
# Postgres copies every finished WAL segment into WAL_DIR as it is written
# (archive_command in docker-compose.clinithetics.yml; at least once a minute,
# archive_timeout=60). This script ships those files off the server and takes
# the daily base backup that WAL is replayed on top of. Together they let
# restore-to-time.sh rebuild the database as it was at any moment since the
# oldest base backup kept.
#
# Usage: pitr.sh ship    upload WAL files not yet uploaded (timer: every 5 minutes)
#        pitr.sh base    take a base backup and upload it (timer: daily)
#        pitr.sh status  newest local base backup and WAL file, and what is waiting to upload
#
# Settings (environment variables):
#   STACK_DIR        Supabase docker/ folder (has docker-compose.yml and .env)
#   ENV_NAME         prod | staging (folder name in the blob container)
#   STORAGE_ACCOUNT  storage account with the db-backups container (unless UPLOAD=skip)
#   PITR_DIR         local folder (default: STACK_DIR/volumes/pitr, on the data disk), holds wal/ and base/
#   KEEP_LOCAL_DAYS  local base backups and WAL to keep (default 8); Azure keeps 35 days
#   UPLOAD           set to "skip" to keep everything local (testing)
#   AZURE_STORAGE_CONNECTION_STRING  if set, used instead of the VM's managed identity
#                    (only for testing against the Azurite emulator)
#
# How long can be lost: WAL is archived locally within a minute and leaves the
# server within about 5 more minutes. If the whole server and its disks were
# lost, up to ~6 minutes of changes could be lost. If only the database is
# damaged (a bad migration, a mistaken delete), recovery can reach the second
# before it, from the local copy.
set -euo pipefail

CMD=${1:-}
STACK_DIR=${STACK_DIR:?STACK_DIR is required}
ENV_NAME=${ENV_NAME:?ENV_NAME is required}
UPLOAD=${UPLOAD:-yes}
KEEP_LOCAL_DAYS=${KEEP_LOCAL_DAYS:-8}
PITR_DIR=${PITR_DIR:-$STACK_DIR/volumes/pitr}   # the db container sees $PITR_DIR/wal as /wal-archive
WAL_DIR=$PITR_DIR/wal
BASE_DIR=$PITR_DIR/base
SHIPPED=$PITR_DIR/shipped   # empty marker files: the WAL file of the same name is in Azure
CONTAINER=db-backups

heartbeat() { command -v logger >/dev/null && logger -t clinithetics-pitr "clinithetics-pitr: $*" || true; }
trap 'heartbeat "$CMD FAILED (line $LINENO)"' ERR

az_auth() {
  if [ -n "${AZURE_STORAGE_CONNECTION_STRING:-}" ]; then
    return 0
  fi
  az account show > /dev/null 2>&1 || az login --identity --output none
  echo "--auth-mode login --account-name ${STORAGE_ACCOUNT:?STORAGE_ACCOUNT is required}"
}

upload() { # upload <local file> <blob name>
  # shellcheck disable=SC2046 # az_auth prints separate words on purpose
  az storage blob upload $(az_auth) --only-show-errors --output none \
    --container-name "$CONTAINER" --name "$2" --file "$1"
}

cd "$STACK_DIR"   # docker compose reads COMPOSE_FILE from .env here
db_sql() { docker compose exec -T db psql -U "${DB_SUPERUSER:-supabase_admin}" -d postgres -X -At -v ON_ERROR_STOP=1 "$@"; }
mkdir -p "$WAL_DIR" "$BASE_DIR" "$SHIPPED"
chmod 700 "$PITR_DIR"

case "$CMD" in
  ship)
    count=0
    if [ "$UPLOAD" != skip ]; then
      # Oldest first, so the copy in Azure never has a gap after a partial run.
      while IFS= read -r f; do
        name=$(basename "$f")
        [ -e "$SHIPPED/$name" ] && continue
        upload "$f" "$ENV_NAME/wal/$name"
        : > "$SHIPPED/$name"
        count=$((count + 1))
      done < <(find "$WAL_DIR" -maxdepth 1 -type f ! -name '*.part' | sort)
    fi
    # Keep a local week: only files already in Azure (or all, when not uploading).
    find "$WAL_DIR" -maxdepth 1 -type f ! -name '*.part' -mtime +"$KEEP_LOCAL_DAYS" | while IFS= read -r f; do
      if [ "$UPLOAD" = skip ] || [ -e "$SHIPPED/$(basename "$f")" ]; then rm -f "$f" "$SHIPPED/$(basename "$f")"; fi
    done
    find "$SHIPPED" -maxdepth 1 -type f -mtime +"$((KEEP_LOCAL_DAYS + 1))" -delete
    waiting=$(find "$WAL_DIR" -maxdepth 1 -type f ! -name '*.part' | while IFS= read -r f; do [ -e "$SHIPPED/$(basename "$f")" ] || echo x; done | wc -l)
    [ "$UPLOAD" = skip ] || heartbeat "ship ok ($ENV_NAME, $count uploaded, $waiting waiting)"
    echo "Shipped $count WAL file(s)."
    ;;

  base)
    stamp=$(date -u +%Y%m%dT%H%M%SZ)
    out=$BASE_DIR/$stamp
    mkdir -p "$out.partial"
    data_dir="${PGDATA_HOST:-$STACK_DIR/volumes/db/data}"
    [ -f "$data_dir/PG_VERSION" ] || { echo "No database files at $data_dir" >&2; exit 1; }

    # Postgres's own online-backup protocol: start, copy the files, stop. The
    # start and stop must happen in the same database session, so one psql
    # session stays open while the files are copied.
    # docker exec -i (not compose exec), which passes each answer back at once.
    db_container=$(docker compose ps -q db)
    [ -n "$db_container" ] || { echo "The db container is not running." >&2; exit 1; }
    coproc PSQL { docker exec -i "$db_container" psql -U "${DB_SUPERUSER:-supabase_admin}" -d postgres -X -q -At -v ON_ERROR_STOP=1; }   # notices go to the log, answers come back here
    to_psql=${PSQL[1]} from_psql=${PSQL[0]}
    echo "SELECT pg_backup_start('clinithetics $ENV_NAME $stamp', true);" >&"$to_psql"
    IFS= read -r -t 120 start_lsn <&"$from_psql" || { echo "pg_backup_start did not answer" >&2; exit 1; }
    [[ $start_lsn =~ ^[0-9A-F]+/[0-9A-F]+$ ]] || { echo "pg_backup_start failed: $start_lsn" >&2; exit 1; }
    echo "Base backup started at WAL position $start_lsn"

    # A live copy: files may change while they are read. That is expected;
    # replaying WAL from the start position makes the copy consistent.
    set +e
    tar -C "$data_dir" -czf "$out.partial/data.tar.gz" \
      --exclude=./pg_wal/* --exclude=./postmaster.pid --exclude=./postmaster.opts \
      --exclude=./pg_replslot/* --exclude=./pg_stat_tmp/* --exclude=./pg_dynshmem/* \
      --exclude=./pg_notify/* --exclude=./pg_serial/* --exclude=./pg_snapshots/* \
      --exclude=./pg_subtrans/* --exclude=./backup_label --exclude=./tablespace_map \
      --warning=no-file-changed --warning=no-file-removed .
    tar_status=$?
    set -e
    [ "$tar_status" -le 1 ] || { echo "Copying the database files failed (tar $tar_status)" >&2; exit 1; }

    # Stop waits until the WAL the copy needs has been archived. The label file
    # is returned base64-encoded so it arrives on one line.
    printf '%s\n' "SELECT translate(encode(convert_to(labelfile, 'UTF8'), 'base64'), E'\\n', '') FROM pg_backup_stop(true);" >&"$to_psql"
    IFS= read -r -t 900 label <&"$from_psql" || { echo "pg_backup_stop did not answer" >&2; exit 1; }
    eval "exec $to_psql>&-"   # end the session
    wait "$PSQL_PID" 2>/dev/null || true
    printf '%s' "$label" | base64 -d > "$out.partial/backup_label"
    grep -q '^START WAL LOCATION' "$out.partial/backup_label" || { echo "pg_backup_stop returned no label" >&2; exit 1; }

    # Supabase keeps its encryption root key (pgsodium) outside the data folder.
    docker compose exec -T db tar -C /etc/postgresql-custom -czf - . > "$out.partial/config.tar.gz"
    (cd "$out.partial" && sha256sum data.tar.gz backup_label config.tar.gz > SHA256SUMS)
    chmod 600 "$out.partial"/*
    mv "$out.partial" "$out"
    echo "Base backup written: $(du -sh "$out" | cut -f1) ($out)"

    if [ "$UPLOAD" != skip ]; then
      for f in data.tar.gz backup_label config.tar.gz SHA256SUMS; do
        upload "$out/$f" "$ENV_NAME/base/$stamp/$f"
      done
      echo "Uploaded to $CONTAINER/$ENV_NAME/base/$stamp/"
    fi
    # Keep the newest base backup always, plus any younger than KEEP_LOCAL_DAYS.
    find "$BASE_DIR" -mindepth 1 -maxdepth 1 -type d -name '*Z' -mtime +"$KEEP_LOCAL_DAYS" | sort | head -n -1 | xargs -r rm -rf
    find "$BASE_DIR" -mindepth 1 -maxdepth 1 -type d -name '*.partial' -mmin +720 -exec rm -rf {} +
    [ "$UPLOAD" = skip ] || heartbeat "base ok ($ENV_NAME, $stamp)"
    ;;

  status)
    echo "Newest base backup: $(find "$BASE_DIR" -mindepth 1 -maxdepth 1 -type d -name '*Z' | sort | tail -n1 | xargs -r basename)"
    echo "Oldest base backup: $(find "$BASE_DIR" -mindepth 1 -maxdepth 1 -type d -name '*Z' | sort | head -n1 | xargs -r basename)"
    newest=$(find "$WAL_DIR" -maxdepth 1 -type f ! -name '*.part' -printf '%T@ %f\n' | sort -n | tail -n1)
    [ -n "$newest" ] && echo "Newest WAL file: ${newest#* } ($(( $(date +%s) - ${newest%%.*} ))s ago)" || echo "Newest WAL file: none yet"
    echo "WAL files kept locally: $(find "$WAL_DIR" -maxdepth 1 -type f ! -name '*.part' | wc -l)"
    db_sql -c "SELECT 'Archiver: ' || archived_count || ' archived, ' || failed_count || ' failed' || coalesce(', last failure ' || last_failed_time::text, '') FROM pg_stat_archiver" || true
    ;;

  *) sed -n '2,30p' "$0"; exit 1 ;;
esac
