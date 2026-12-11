-- Patient-reviewed pre-visit summaries: patient ownership, explicit sharing and clinical access.
SELECT tests.create_user('pre-owner@x', '{"role":"doctor","first_name":"Neo","last_name":"Kgosi","registration_council":"BHPC","registration_number":"PRE-1"}') AS owner_id \gset
SELECT tests.create_user('pre-nurse@x') AS nurse \gset
SELECT tests.create_user('pre-reception@x') AS reception \gset
SELECT tests.create_user('pre-patient@x', '{"role":"patient"}') AS portal_user \gset
SELECT tests.create_user('pre-outsider@x', '{"role":"patient"}') AS outsider \gset
SELECT tests.create_user('pre-owner-b@x', '{"role":"doctor","first_name":"Pieter","last_name":"Botha","registration_council":"HPCSA","registration_number":"PRE-2"}') AS owner_b \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'owner_id', :'owner_b');

SELECT tests.login(:'owner_id', 'aal2');
SELECT public.create_practice('Pre-visit Clinic', 'BW', 'Main') AS pa \gset
SELECT id AS site_a FROM public.sites WHERE practice_id = :'pa' LIMIT 1 \gset
SELECT id AS provider_a FROM public.providers WHERE practice_id = :'pa' LIMIT 1 \gset
SELECT (public.register_patient(:'pa', 'Kabo', 'Dube'))->>'patient_id' AS pat \gset
SELECT tests.login(:'owner_b', 'aal2');
SELECT public.create_practice('Other Pre-visit Clinic', 'ZA', 'Main') AS pb \gset
SELECT tests.logout();
SELECT tests.add_staff(:'pa', :'nurse', 'nurse') \gset
SELECT tests.add_staff(:'pa', :'reception', 'receptionist') \gset
INSERT INTO public.patient_portal_links (practice_id, patient_id, user_id, status, verified_at)
VALUES (:'pa', :'pat', :'portal_user', 'verified', now());
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type, reason_for_visit)
VALUES (:'pa', :'site_a', :'pat', :'provider_a', now() + interval '1 day', now() + interval '1 day 30 minutes', 'in_person', 'Headache');
SELECT id AS appt FROM public.appointments WHERE patient_id = :'pat' \gset

SELECT tests.login(:'portal_user');
SELECT public.save_pre_visit_summary(:'appt', 'Headache for three days, worse in bright light.',
  '{"chief_concern":"Headache","symptoms":["Light sensitivity"],"duration":"Three days","severity":"Not provided","relevant_history":"Not provided","current_medications":"Not provided","allergies":"Not provided","questions":[],"additional_notes":"Not provided"}'::jsonb,
  false) AS draft \gset
SELECT tests.is(((:'draft')::public.pre_visit_summaries).status, 'draft', 'the patient saves a private draft');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 1, 'the patient reads their own draft');
SELECT tests.throws(format($$ INSERT INTO public.pre_visit_summaries (practice_id, site_id, patient_id, appointment_id, concerns, summary, created_by) VALUES (%L, %L, %L, %L, 'long enough text', '{}', %L) $$,
  :'pa', :'site_a', :'pat', :'appt', :'portal_user'), 'permission denied', 'patients cannot bypass the validated save function');

SELECT tests.login(:'nurse', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 0, 'clinical staff cannot read a private draft');
SELECT tests.login(:'portal_user');
SELECT public.save_pre_visit_summary(:'appt', 'Headache for three days, worse in bright light.',
  '{"chief_concern":"Headache","symptoms":["Light sensitivity"],"duration":"Three days","severity":"Moderate","relevant_history":"Not provided","current_medications":"Not provided","allergies":"Not provided","questions":[],"additional_notes":"Not provided"}'::jsonb,
  true) AS shared \gset
SELECT tests.is(((:'shared')::public.pre_visit_summaries).status, 'shared', 'the patient explicitly shares the reviewed summary');
SELECT tests.ok(((:'shared')::public.pre_visit_summaries).shared_at IS NOT NULL, 'sharing records the sharing time');

SELECT tests.login(:'nurse', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 1, 'a nurse with MFA and site access reads the shared summary');
SELECT tests.login(:'nurse', 'aal1');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 0, 'a nurse without required MFA cannot read it');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 0, 'reception cannot read clinical pre-visit details');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 0, 'another practice cannot read the summary');
SELECT tests.login(:'outsider');
SELECT tests.is((SELECT count(*)::int FROM public.pre_visit_summaries), 0, 'another portal user cannot read the summary');
SELECT tests.throws(format($$ SELECT public.save_pre_visit_summary(%L, 'I also have a headache', '{"chief_concern":"Headache","symptoms":[],"duration":"Not provided","severity":"Not provided","relevant_history":"Not provided","current_medications":"Not provided","allergies":"Not provided","questions":[],"additional_notes":"Not provided"}'::jsonb, true) $$, :'appt'),
  'NOT_ALLOWED', 'another portal user cannot write to this appointment');

SELECT tests.login(:'portal_user');
SELECT tests.throws(format($$ SELECT public.save_pre_visit_summary(%L, 'short', '{"chief_concern":"Headache","symptoms":[],"questions":[]}'::jsonb, false) $$, :'appt'),
  'INVALID_CONCERNS', 'concerns must contain enough detail');
SELECT tests.throws(format($$ SELECT public.save_pre_visit_summary(%L, 'Headache for three days', '{"chief_concern":42}'::jsonb, false) $$, :'appt'),
  'INVALID_SUMMARY', 'malformed structured summaries are refused');
SELECT public.save_pre_visit_summary(:'appt', 'Headache for four days, worse in bright light.',
  '{"chief_concern":"Headache","symptoms":["Light sensitivity"],"duration":"Four days","severity":"Moderate","relevant_history":"Not provided","current_medications":"Not provided","allergies":"Not provided","questions":[],"additional_notes":"Not provided"}'::jsonb,
  false) AS edited \gset
SELECT tests.is(((:'edited')::public.pre_visit_summaries).status, 'shared', 'editing a shared summary does not silently unshare it');
SELECT tests.ok((SELECT count(*) = 1 FROM public.audit_events WHERE target_table = 'pre_visit_summaries' AND target_id = ((:'edited')::public.pre_visit_summaries).id
  AND metadata::text NOT LIKE '%Headache for four days%'), 'audit events contain no patient concerns text');

SELECT tests.anon();
SELECT tests.throws($$ SELECT count(*) FROM public.pre_visit_summaries $$, 'permission denied', 'anonymous users cannot read summaries');
SELECT tests.throws(format($$ SELECT public.save_pre_visit_summary(%L, 'Headache for three days', '{}'::jsonb, true) $$, :'appt'),
  'permission denied', 'anonymous users cannot call the save function');
