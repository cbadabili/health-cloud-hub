-- Increment 2 front-desk database coverage.
SELECT tests.create_user('front-desk-owner@x', '{"role":"doctor","first_name":"Naledi","last_name":"Molefe","registration_council":"BHPC","registration_number":"BHPC-FD-1"}') AS owner_id \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id = :'owner_id';
SELECT tests.login(:'owner_id', 'aal2');
SELECT public.create_practice('Front Desk Clinic', 'BW', 'Main') AS practice_id \gset
SELECT id AS site_id FROM public.sites WHERE practice_id = :'practice_id' LIMIT 1 \gset
SELECT id AS provider_id FROM public.providers WHERE practice_id = :'practice_id' LIMIT 1 \gset
SELECT (public.register_patient(:'practice_id', 'Kabo', 'Molefe'))->>'patient_id' AS patient_id \gset
SELECT tests.logout();

INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, appointment_type, ends_at)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', now() + interval '1 day', 'in_person', now() + interval '1 day 30 minutes');
SELECT id AS appointment_id FROM public.appointments WHERE patient_id = :'patient_id' \gset
SELECT tests.is((SELECT status FROM public.appointments WHERE id = :'appointment_id'), 'booked',
  'new appointments default to booked');
SELECT tests.throws(format($f$ INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, appointment_type, status, ends_at)
  VALUES (%L, %L, %L, %L, now() + interval '2 days', 'in_person', 'waiting', now() + interval '2 days 30 minutes') $f$,
  :'practice_id', :'site_id', :'patient_id', :'provider_id'), 'check constraint', 'an unknown appointment status is refused');

-- Availability access and cross-practice integrity.
SELECT tests.create_user('front-desk-owner-b@x', '{"role":"doctor","first_name":"Pieter","last_name":"Botha","registration_council":"HPCSA","registration_number":"FD-2"}') AS owner_b \gset
SELECT tests.create_user('front-desk-manager@x') AS manager_a \gset
SELECT tests.create_user('front-desk-reception@x') AS reception_a \gset
SELECT tests.create_user('front-desk-clinician@x', '{"role":"doctor","first_name":"Kabelo","last_name":"Molefe","registration_council":"BHPC","registration_number":"FD-3"}') AS clinician_a \gset
SELECT tests.create_user('front-desk-clinician-2@x', '{"role":"doctor","first_name":"Thato","last_name":"Molefe","registration_council":"BHPC","registration_number":"FD-4"}') AS clinician_other \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'owner_b', :'clinician_a', :'clinician_other');
SELECT tests.login(:'owner_b', 'aal2');
SELECT public.create_practice('Other Front Desk Clinic', 'ZA', 'Main') AS practice_b \gset
SELECT tests.logout();
SELECT id AS site_b FROM public.sites WHERE practice_id = :'practice_b' LIMIT 1 \gset
SELECT id AS provider_b FROM public.providers WHERE practice_id = :'practice_b' LIMIT 1 \gset
SELECT tests.add_staff(:'practice_id', :'manager_a', 'manager') \gset
SELECT tests.add_staff(:'practice_id', :'reception_a', 'receptionist') \gset
SELECT tests.add_staff(:'practice_id', :'clinician_a', 'clinician') \gset
SELECT tests.add_staff(:'practice_id', :'clinician_other', 'clinician') \gset
SELECT id AS provider_a2 FROM public.providers WHERE user_id = :'clinician_a' \gset
SELECT id AS provider_other FROM public.providers WHERE user_id = :'clinician_other' \gset

SELECT tests.login(:'owner_id', 'aal2');
INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
VALUES (:'practice_id', :'provider_id', :'site_id', 1, '09:00', '12:00');
INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
VALUES (:'practice_id', :'provider_id', CURRENT_DATE + 30, 'Annual leave');
SELECT tests.login(:'manager_a', 'aal2');
INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
VALUES (:'practice_id', :'provider_id', :'site_id', 2, '09:00', '12:00');
INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
VALUES (:'practice_id', :'provider_id', CURRENT_DATE + 31, 'Training');
SELECT tests.login(:'clinician_a', 'aal2');
INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
VALUES (:'practice_id', :'provider_a2', :'site_id', 3, '09:00', '12:00');
INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
VALUES (:'practice_id', :'provider_a2', CURRENT_DATE + 32, 'Leave');
SELECT tests.throws(format($f$ INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
  VALUES (%L, %L, %L, 4, '09:00', '12:00') $f$, :'practice_id', :'provider_other', :'site_id'),
  'row-level security|permission denied', 'a clinician cannot edit another clinician''s weekly availability');
SELECT tests.throws(format($f$ INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
  VALUES (%L, %L, CURRENT_DATE + 33, 'Leave') $f$, :'practice_id', :'provider_other'),
  'row-level security|permission denied', 'a clinician cannot edit another clinician''s exception');
SELECT tests.login(:'reception_a', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
  VALUES (%L, %L, %L, 4, '09:00', '12:00') $f$, :'practice_id', :'provider_id', :'site_id'),
  'row-level security|permission denied', 'reception can read but cannot change availability');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
  VALUES (%L, %L, CURRENT_DATE + 34, 'Leave') $f$, :'practice_id', :'provider_id'),
  'row-level security|permission denied', 'another practice cannot change availability');
SELECT tests.login(:'owner_id', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
  VALUES (%L, %L, %L, 4, '09:00', '12:00') $f$, :'practice_id', :'provider_b', :'site_id'),
  'CROSS_PRACTICE_REFERENCE: provider', 'availability cannot refer to a provider from another practice');
SELECT tests.throws(format($f$ INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
  VALUES (%L, %L, %L, 4, '09:00', '12:00') $f$, :'practice_id', :'provider_id', :'site_b'),
  'CROSS_PRACTICE_REFERENCE: site', 'availability cannot refer to a site from another practice');
SELECT tests.anon();
SELECT tests.throws($$ SELECT * FROM public.provider_availability $$, 'permission denied', 'anonymous users cannot read availability');
SELECT tests.throws($$ INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason) VALUES (gen_random_uuid(), gen_random_uuid(), CURRENT_DATE, 'Leave') $$,
  'permission denied', 'anonymous users cannot change exceptions');

-- Provider overlap and exclusive-room rules.
SELECT tests.logout();
INSERT INTO public.rooms (practice_id, site_id, name, exclusive)
VALUES (:'practice_id', :'site_id', 'Exclusive room', true) RETURNING id AS exclusive_room \gset
INSERT INTO public.rooms (practice_id, site_id, name, exclusive)
VALUES (:'practice_id', :'site_id', 'Shared room', false) RETURNING id AS shared_room \gset
SELECT (now() + interval '5 days')::timestamptz AS overlap_start \gset
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, room_id, appointment_date, ends_at, appointment_type)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'exclusive_room', :'overlap_start', :'overlap_start'::timestamptz + interval '60 minutes', 'in_person');
SELECT tests.throws(format($f$ INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type)
  VALUES (%L, %L, %L, %L, %L::timestamptz + interval '30 minutes', %L::timestamptz + interval '60 minutes', 'in_person') $f$,
  :'practice_id', :'site_id', :'patient_id', :'provider_id', :'overlap_start', :'overlap_start'),
  'SLOT_TAKEN', 'overlapping appointments for one provider are refused');
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'overlap_start'::timestamptz + interval '60 minutes',
        :'overlap_start'::timestamptz + interval '90 minutes', 'in_person');
SELECT tests.ok((SELECT count(*) = 1 FROM public.appointments
  WHERE provider_id = :'provider_id' AND appointment_date = :'overlap_start'::timestamptz + interval '60 minutes'),
  'back-to-back appointments are allowed');
SELECT (now() + interval '6 days')::timestamptz AS room_start \gset
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, room_id, appointment_date, ends_at, appointment_type)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'exclusive_room', :'room_start', :'room_start'::timestamptz + interval '60 minutes', 'in_person');
SELECT tests.throws(format($f$ INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, room_id, appointment_date, ends_at, appointment_type)
  VALUES (%L, %L, %L, %L, %L, %L::timestamptz + interval '15 minutes', %L::timestamptz + interval '45 minutes', 'in_person') $f$,
  :'practice_id', :'site_id', :'patient_id', :'provider_a2', :'exclusive_room', :'room_start', :'room_start'),
  'ROOM_TAKEN', 'an exclusive room refuses overlapping bookings for another provider');
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, room_id, appointment_date, ends_at, appointment_type)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_a2', :'shared_room', :'room_start', :'room_start'::timestamptz + interval '60 minutes', 'in_person'),
       (:'practice_id', :'site_id', :'patient_id', :'provider_other', :'shared_room', :'room_start'::timestamptz + interval '15 minutes', :'room_start'::timestamptz + interval '45 minutes', 'in_person');
SELECT tests.ok((SELECT count(*) = 2 FROM public.appointments WHERE room_id = :'shared_room'),
  'a shared room permits overlapping bookings');
SELECT (now() + interval '7 days')::timestamptz AS inactive_start \gset
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type, status)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'inactive_start', :'inactive_start'::timestamptz + interval '60 minutes', 'in_person', 'cancelled'),
       (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'inactive_start'::timestamptz + interval '1 day', :'inactive_start'::timestamptz + interval '1 day 60 minutes', 'in_person', 'no_show');
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type)
VALUES (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'inactive_start'::timestamptz + interval '15 minutes', :'inactive_start'::timestamptz + interval '45 minutes', 'in_person'),
       (:'practice_id', :'site_id', :'patient_id', :'provider_id', :'inactive_start'::timestamptz + interval '1 day 15 minutes', :'inactive_start'::timestamptz + interval '1 day 45 minutes', 'in_person');
SELECT tests.ok((SELECT count(*) = 2 FROM public.appointments WHERE provider_id = :'provider_id'
  AND appointment_date IN (:'inactive_start'::timestamptz + interval '15 minutes', :'inactive_start'::timestamptz + interval '1 day 15 minutes')),
  'cancelled and no-show appointments do not block new bookings');

-- Staff booking, override auditing, transitions, rescheduling and diary scope.
SELECT tests.logout();
INSERT INTO public.sites (practice_id, name, timezone)
VALUES (:'practice_id', 'Branch', 'Africa/Gaborone') RETURNING id AS site_a2 \gset
SELECT tests.create_user('front-desk-nurse@x') AS nurse_a \gset
SELECT tests.create_user('front-desk-deactivated@x') AS deactivated_reception \gset
SELECT tests.create_user('front-desk-site-reception@x') AS site_reception \gset
SELECT tests.create_user('front-desk-unverified@x', '{"role":"doctor","first_name":"Unverified","last_name":"Clinician"}') AS unverified_clinician \gset
SELECT tests.add_staff(:'practice_id', :'nurse_a', 'nurse') \gset
SELECT tests.add_staff(:'practice_id', :'deactivated_reception', 'receptionist') AS deactivated_membership \gset
SELECT tests.add_staff(:'practice_id', :'site_reception', 'receptionist', ARRAY[:'site_a2']::uuid[]) \gset
SELECT tests.add_staff(:'practice_id', :'unverified_clinician', 'clinician') \gset
SELECT id AS provider_unverified FROM public.providers WHERE user_id = :'unverified_clinician' \gset
SELECT tests.login(:'owner_id', 'aal2');
SELECT public.deactivate_staff(:'deactivated_membership');

INSERT INTO public.provider_availability (practice_id, provider_id, site_id, weekday, start_time, end_time)
SELECT :'practice_id', p.id, s.id, days.weekday, '00:00', '23:59'
FROM public.providers p
JOIN public.sites s ON s.practice_id = p.practice_id
CROSS JOIN generate_series(0, 6) AS days(weekday)
WHERE p.practice_id = :'practice_id' AND p.id <> :'provider_unverified'
  AND (s.id = :'site_id' OR (s.id = :'site_a2' AND p.id = :'provider_id'));
SELECT ((CURRENT_DATE + 10)::timestamp + TIME '09:00') AT TIME ZONE 'Africa/Gaborone' AS test_start \gset
SELECT ((CURRENT_DATE + 20)::timestamp + TIME '09:00') AT TIME ZONE 'Africa/Gaborone' AS override_start \gset
INSERT INTO public.availability_exceptions (practice_id, provider_id, date, reason)
VALUES (:'practice_id', :'provider_id', CURRENT_DATE + 20, 'Practice closed');

SELECT tests.login(:'owner_id', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL, :'test_start', 30, 'in_person', 'Owner booking', false) AS booked_owner \gset
SELECT tests.login(:'manager_a', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL, :'test_start'::timestamptz + interval '1 hour', 30, 'in_person', 'Manager booking', false) AS booked_manager \gset
SELECT tests.login(:'reception_a', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL, :'test_start'::timestamptz + interval '2 hours', 30, 'in_person', 'Reception booking', false) AS booked_reception \gset
SELECT tests.login(:'nurse_a', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL, :'test_start'::timestamptz + interval '3 hours', 30, 'in_person', 'Nurse booking', false) AS booked_nurse \gset
SELECT tests.login(:'clinician_a', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_a2', :'site_id', NULL, :'test_start', 30, 'in_person', 'Clinician booking', false) AS booked_clinician \gset
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Other practice', false) $f$,
  :'patient_id', :'provider_id', :'site_id', :'test_start'), 'NOT_ALLOWED', 'another practice cannot book a clinic appointment');
SELECT tests.login(:'manager_a', 'aal1');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'MFA', false) $f$,
  :'patient_id', :'provider_id', :'site_id', :'test_start'::timestamptz + interval '5 hours'), 'NOT_ALLOWED', 'booking requires aal2 when MFA is enabled');
SELECT tests.login(:'deactivated_reception', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Deactivated', false) $f$,
  :'patient_id', :'provider_id', :'site_id', :'test_start'::timestamptz + interval '5 hours'), 'NOT_ALLOWED', 'deactivated staff cannot book');
SELECT tests.login(:'unverified_clinician', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Unverified', false) $f$,
  :'patient_id', :'provider_unverified', :'site_id', :'test_start'::timestamptz + interval '5 hours'), 'NOT_ALLOWED', 'unverified clinicians cannot book');
SELECT tests.login(:'site_reception', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Wrong site', false) $f$,
  :'patient_id', :'provider_id', :'site_id', :'test_start'::timestamptz + interval '5 hours'), 'NOT_ALLOWED', 'a site-scoped receptionist cannot book at another site');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_a2', NULL,
  :'test_start'::timestamptz + interval '4 hours', 30, 'in_person', 'Branch booking', false) AS booked_branch \gset

SELECT tests.login(:'reception_a', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Outside hours', false) $f$,
  :'patient_id', :'provider_id', :'site_id', :'override_start'), 'OUTSIDE_AVAILABILITY', 'staff bookings outside hours need an override');
SELECT tests.login(:'nurse_a', 'aal2');
SELECT tests.throws(format($f$ SELECT public.staff_book_appointment(%L, %L, %L, NULL, %L, 30, 'in_person', 'Override denied', true) $f$,
  :'patient_id', :'provider_id', :'site_id', :'override_start'), 'NOT_ALLOWED', 'nurses cannot override provider availability');
SELECT tests.login(:'reception_a', 'aal2');
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL,
  :'override_start', 30, 'in_person', 'Approved override', true) AS booked_override \gset
SELECT tests.login(:'owner_id', 'aal2');
SELECT tests.ok((SELECT metadata->>'availability_override' = 'true' FROM public.audit_events
  WHERE action = 'appointment.availability_override' AND target_id = :'booked_override'),
  'the availability override is audited');

-- Availability helper and rescheduling use site-local hours.
SELECT public.staff_book_appointment(:'patient_id', :'provider_id', :'site_id', NULL,
  :'test_start'::timestamptz + interval '6 hours', 30, 'in_person', 'Reschedule test', false) AS booked_reschedule \gset
SELECT public.reschedule_appointment(:'booked_reschedule', :'test_start'::timestamptz + interval '7 hours', 45, NULL);
SELECT tests.ok((SELECT appointment_date = :'test_start'::timestamptz + interval '7 hours'
    AND ends_at = :'test_start'::timestamptz + interval '7 hours 45 minutes'
  FROM public.appointments WHERE id = :'booked_reschedule'), 'a booked appointment can be rescheduled with its new duration');
SELECT tests.throws(format($f$ SELECT public.reschedule_appointment(%L, %L, 30, NULL) $f$,
  :'booked_override', :'override_start'), 'OUTSIDE_AVAILABILITY', 'rescheduling cannot override provider availability');

-- Every legal status transition and representative illegal transitions.
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'in_room', NULL) $f$, :'booked_owner'),
  'INVALID_STATUS_TRANSITION', 'booked cannot move directly to in-room');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'completed', NULL) $f$, :'booked_owner'),
  'INVALID_STATUS_TRANSITION', 'booked cannot move directly to completed');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'cancelled', NULL) $f$, :'booked_owner'),
  'REASON_REQUIRED', 'cancellation requires a reason');
SELECT public.set_appointment_status(:'booked_owner', 'checked_in', NULL);
SELECT tests.ok((SELECT checked_in_at IS NOT NULL FROM public.appointments WHERE id = :'booked_owner'), 'checked-in status records its timestamp');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'no_show', NULL) $f$, :'booked_owner'),
  'INVALID_STATUS_TRANSITION', 'checked-in cannot move to no-show');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'completed', NULL) $f$, :'booked_owner'),
  'INVALID_STATUS_TRANSITION', 'checked-in cannot move directly to completed');
SELECT public.set_appointment_status(:'booked_owner', 'cancelled', 'Patient called to cancel');
SELECT tests.ok((SELECT status = 'cancelled' AND cancelled_reason = 'Patient called to cancel'
  FROM public.appointments WHERE id = :'booked_owner'), 'checked-in can be cancelled with a recorded reason');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'no_show', NULL) $f$, :'booked_owner'),
  'INVALID_STATUS_TRANSITION', 'cancelled appointments cannot transition again');
SELECT public.set_appointment_status(:'booked_manager', 'no_show', NULL);
SELECT tests.is((SELECT status FROM public.appointments WHERE id = :'booked_manager'), 'no_show', 'booked can transition to no-show');
SELECT public.set_appointment_status(:'booked_reception', 'checked_in', NULL);
SELECT public.set_appointment_status(:'booked_reception', 'in_room', NULL);
SELECT tests.ok((SELECT checked_in_at IS NOT NULL AND in_room_at IS NOT NULL
  FROM public.appointments WHERE id = :'booked_reception'), 'checked-in can move to in-room and records both timestamps');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'cancelled', 'Too late') $f$, :'booked_reception'),
  'INVALID_STATUS_TRANSITION', 'in-room cannot be cancelled');
SELECT public.set_appointment_status(:'booked_reception', 'completed', NULL);
SELECT tests.ok((SELECT status = 'completed' AND completed_at IS NOT NULL
  FROM public.appointments WHERE id = :'booked_reception'), 'in-room can move to completed and records its timestamp');
SELECT tests.throws(format($f$ SELECT public.set_appointment_status(%L, 'checked_in', NULL) $f$, :'booked_reception'),
  'INVALID_STATUS_TRANSITION', 'completed appointments cannot transition again');

SELECT tests.login(:'site_reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.practice_diary(:'practice_id', :'test_start'::timestamptz - interval '1 day', :'override_start'::timestamptz + interval '1 day', NULL)),
  1, 'the diary returns only appointments at a site-scoped receptionist''s site');
SELECT tests.throws(format($f$ SELECT * FROM public.practice_diary(%L, %L, %L, %L) $f$,
  :'practice_id', :'test_start'::timestamptz - interval '1 day', :'override_start'::timestamptz + interval '1 day', :'site_id'),
  'NOT_ALLOWED', 'a site-scoped receptionist cannot query another site');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.throws(format($f$ SELECT * FROM public.practice_diary(%L, %L, %L, NULL) $f$,
  :'practice_id', :'test_start'::timestamptz - interval '1 day', :'override_start'::timestamptz + interval '1 day'),
  'NOT_ALLOWED', 'another practice cannot read the diary');
SELECT tests.anon();
SELECT tests.throws($$ SELECT public.staff_book_appointment(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), NULL, now(), 30, 'in_person', 'No', false) $$,
  'permission denied', 'anonymous users cannot book for a practice');
SELECT tests.throws($$ SELECT public.reschedule_appointment(gen_random_uuid(), now(), 30, NULL) $$,
  'permission denied', 'anonymous users cannot reschedule appointments');
SELECT tests.throws($$ SELECT public.set_appointment_status(gen_random_uuid(), 'completed', NULL) $$,
  'permission denied', 'anonymous users cannot change appointment status');
SELECT tests.throws($$ SELECT * FROM public.practice_diary(gen_random_uuid(), now(), now() + interval '1 day', NULL) $$,
  'permission denied', 'anonymous users cannot read the diary');
