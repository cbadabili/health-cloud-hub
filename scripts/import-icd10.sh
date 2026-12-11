#!/usr/bin/env bash
# Load ICD-10 codes into public.icd10_codes from a CSV file with a header row
# "code,description" (quoted fields allowed). Safe to run again: existing codes
# get the new description; codes are never deleted, because diagnoses point at them.
#
# The full WHO list is NOT in this repository: its licence has to be confirmed
# first (see docs/GO-LIVE.md). Get the file under a licence you hold, turn it
# into this two-column CSV, then run:
#
#   DATABASE_URL='postgresql://postgres:...@localhost:5432/postgres' scripts/import-icd10.sh codes.csv
#
# On the Azure VM the database runs in Docker; see infra/azure/README.md
# ("Load the ICD-10 list") for the one-line docker exec form.
# To try it locally: scripts/import-icd10.sh supabase/tests/fixtures/icd10-sample.csv
set -euo pipefail

file="${1:-}"
if [[ -z "$file" || ! -f "$file" ]]; then
  echo "usage: DATABASE_URL=... $0 <codes.csv>" >&2
  exit 2
fi
if [[ "$(head -n1 "$file" | tr -d '\r' | tr 'A-Z' 'a-z')" != "code,description" ]]; then
  echo "error: the first line must be exactly: code,description" >&2
  exit 2
fi

psql_cmd=(psql -v ON_ERROR_STOP=1 -X -q)
[[ -n "${DATABASE_URL:-}" ]] && psql_cmd+=("$DATABASE_URL")

"${psql_cmd[@]}" <<SQL
BEGIN;
CREATE TEMP TABLE icd10_import (code TEXT, description TEXT) ON COMMIT DROP;
\copy icd10_import FROM '$(realpath "$file")' WITH (FORMAT csv, HEADER true)
WITH clean AS (
  SELECT DISTINCT ON (c) c AS code, d AS description
  FROM (SELECT upper(btrim(code)) AS c, btrim(description) AS d FROM icd10_import) x
  WHERE c ~ '^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$' AND length(d) BETWEEN 1 AND 500
  ORDER BY c
)
INSERT INTO public.icd10_codes (code, description)
SELECT code, description FROM clean
ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description, updated_at = now()
  WHERE public.icd10_codes.description IS DISTINCT FROM EXCLUDED.description;
SELECT format('rows in file: %s, valid codes: %s, codes in database: %s',
  (SELECT count(*) FROM icd10_import),
  (SELECT count(*) FROM icd10_import WHERE upper(btrim(code)) ~ '^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$'),
  (SELECT count(*) FROM public.icd10_codes)) AS result \gset
\echo :result
COMMIT;
SQL
