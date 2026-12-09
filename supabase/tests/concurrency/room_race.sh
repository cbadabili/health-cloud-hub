#!/usr/bin/env bash
# Two providers book overlapping visits into one exclusive room: exactly one wins.
set -euo pipefail
DB="$1"
q() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$DB" "$@"; }

DOC1=$(q -c "SELECT tests.create_user('room-doc1@x', '{\"role\":\"doctor\",\"first_name\":\"Dineo\",\"last_name\":\"One\",\"registration_council\":\"BHPC\",\"registration_number\":\"RR-1\"}')")
DOC2=$(q -c "SELECT tests.create_user('room-doc2@x', '{\"role\":\"doctor\",\"first_name\":\"Dineo\",\"last_name\":\"Two\",\"registration_council\":\"BHPC\",\"registration_number\":\"RR-2\"}')")
q -c "UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN ('$DOC1', '$DOC2')" >/dev/null
PRACTICE=$(q -c "WITH login AS (SELECT tests.login('$DOC1', 'aal2')) SELECT public.create_practice('Room Race Clinic', 'BW') FROM login")
q -c "SELECT tests.add_staff('$PRACTICE', '$DOC2', 'clinician')" >/dev/null
PROVIDER1=$(q -c "SELECT id FROM public.providers WHERE user_id = '$DOC1'")
PROVIDER2=$(q -c "SELECT id FROM public.providers WHERE user_id = '$DOC2'")
SITE=$(q -c "SELECT id FROM public.sites WHERE practice_id = '$PRACTICE' LIMIT 1")
ROOM=$(q -c "INSERT INTO public.rooms (practice_id, site_id, name, exclusive) VALUES ('$PRACTICE', '$SITE', 'Race room', true) RETURNING id")
PATIENT1=$(q -c "WITH login AS (SELECT tests.login('$DOC1', 'aal2')) SELECT (public.register_patient('$PRACTICE', 'Room', 'Patient One'))->>'patient_id' FROM login")
PATIENT2=$(q -c "WITH login AS (SELECT tests.login('$DOC1', 'aal2')) SELECT (public.register_patient('$PRACTICE', 'Room', 'Patient Two'))->>'patient_id' FROM login")
q -c "INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
  SELECT '$PRACTICE', p.id, '$SITE', days.weekday, '00:00', '23:59'
  FROM public.providers p CROSS JOIN generate_series(0, 6) AS days(weekday) WHERE p.practice_id = '$PRACTICE'" >/dev/null
SLOT=$(q -c "SELECT (('now'::timestamptz + interval '3 days')::date + TIME '12:00') AT TIME ZONE 'Africa/Gaborone'")

book() {
  psql -X -q -At -d "$DB" <<SQL 2>&1
SELECT tests.login('$1', 'aal2');
BEGIN;
SELECT CASE WHEN public.staff_book_appointment('$2', '$3', '$SITE', '$ROOM', '$SLOT', 60, 'in_person', 'Room race', false) IS NOT NULL THEN 'BOOKED' END;
SELECT pg_sleep(1);
COMMIT;
SQL
}
book "$DOC1" "$PATIENT1" "$PROVIDER1" > /tmp/room_race_1.$$ &
book "$DOC1" "$PATIENT2" "$PROVIDER2" > /tmp/room_race_2.$$ &
wait
booked=$(cat /tmp/room_race_1.$$ /tmp/room_race_2.$$ | grep -c BOOKED || true)
taken=$(cat /tmp/room_race_1.$$ /tmp/room_race_2.$$ | grep -c ROOM_TAKEN || true)
rows=$(q -c "SELECT count(*) FROM public.appointments WHERE reason_for_visit = 'Room race'")
rm -f /tmp/room_race_1.$$ /tmp/room_race_2.$$
if [[ "$booked" == 1 && "$taken" == 1 && "$rows" == 1 ]]; then
  echo "ok - parallel appointments for an exclusive room: exactly one succeeds, the other gets ROOM_TAKEN"
else
  echo "not ok - room race: booked=$booked room_taken=$taken rows=$rows"
  exit 1
fi
