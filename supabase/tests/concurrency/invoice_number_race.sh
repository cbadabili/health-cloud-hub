#!/usr/bin/env bash
# Two cashiers issue invoices at the same moment: both succeed with different, consecutive numbers.
set -euo pipefail
DB="$1"
q() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$DB" "$@"; }

DOC=$(q -c "SELECT tests.create_user('inv-race-doc@x', '{\"role\":\"doctor\",\"first_name\":\"Neo\",\"last_name\":\"Race\",\"registration_council\":\"BHPC\",\"registration_number\":\"IR-1\"}')")
q -c "UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id = '$DOC'" >/dev/null
PRACTICE=$(q -c "WITH login AS (SELECT tests.login('$DOC', 'aal2')) SELECT public.create_practice('Invoice Race Clinic', 'BW') FROM login")
SITE=$(q -c "SELECT id FROM public.sites WHERE practice_id = '$PRACTICE' LIMIT 1")
PATIENT=$(q -c "WITH login AS (SELECT tests.login('$DOC', 'aal2')) SELECT (public.register_patient('$PRACTICE', 'Race', 'Patient'))->>'patient_id' FROM login")
draft() {
  q -c "WITH login AS (SELECT tests.login('$DOC', 'aal2')) SELECT public.create_invoice('$PATIENT', '$SITE') FROM login" | tail -1
}
INV1=$(draft); INV2=$(draft)
q -c "INSERT INTO public.invoice_lines (practice_id, invoice_id, description, unit_price) VALUES ('$PRACTICE', '$INV1', 'Visit', 100), ('$PRACTICE', '$INV2', 'Visit', 100)" >/dev/null

issue() {
  psql -X -q -At -d "$DB" <<SQL 2>&1
SELECT tests.login('$DOC', 'aal2');
BEGIN;
SELECT 'NUMBER ' || public.issue_invoice('$1');
SELECT pg_sleep(1);
COMMIT;
SQL
}
issue "$INV1" > /tmp/inv_race_1.$$ &
issue "$INV2" > /tmp/inv_race_2.$$ &
wait
numbers=$(cat /tmp/inv_race_1.$$ /tmp/inv_race_2.$$ | grep -o 'NUMBER INV-[0-9]*' | sort -u | tr '\n' ' ')
rm -f /tmp/inv_race_1.$$ /tmp/inv_race_2.$$
stored=$(q -c "SELECT string_agg(invoice_number, ' ' ORDER BY invoice_number) FROM public.invoices WHERE practice_id = '$PRACTICE'")
if [[ "$numbers" == "NUMBER INV-000001 NUMBER INV-000002 " && "$stored" == "INV-000001 INV-000002" ]]; then
  echo "ok - two invoices issued at once get different, consecutive numbers"
else
  echo "not ok - invoice race: returned=[$numbers] stored=[$stored]"
  exit 1
fi
