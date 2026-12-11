-- Increment 3: clinical encounters.
SELECT tests.create_user('enc-owner@x', '{"role":"doctor","first_name":"Naledi","last_name":"Sello","registration_council":"BHPC","registration_number":"ENC-1"}') AS owner_id \gset
SELECT tests.create_user('enc-doc2@x', '{"role":"doctor","first_name":"Kabelo","last_name":"Sello","registration_council":"BHPC","registration_number":"ENC-2"}') AS doc2 \gset
SELECT tests.create_user('enc-owner-b@x', '{"role":"doctor","first_name":"Pieter","last_name":"Botha","registration_council":"HPCSA","registration_number":"ENC-3"}') AS owner_b \gset
SELECT tests.create_user('enc-nurse@x') AS nurse \gset
SELECT tests.create_user('enc-reception@x') AS reception \gset
SELECT tests.create_user('enc-manager@x') AS manager \gset
SELECT tests.create_user('enc-portal@x') AS portal_user \gset
SELECT tests.create_user('enc-biller@x') AS biller \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'owner_id', :'doc2', :'owner_b');

SELECT tests.login(:'owner_id', 'aal2');
SELECT public.create_practice('Encounter Clinic', 'BW', 'Main') AS pa \gset
SELECT id AS site_a FROM public.sites WHERE practice_id = :'pa' LIMIT 1 \gset
SELECT id AS provider_a FROM public.providers WHERE practice_id = :'pa' LIMIT 1 \gset
SELECT (public.register_patient(:'pa', 'Kabo', 'Dube'))->>'patient_id' AS pat \gset
SELECT (public.register_patient(:'pa', 'Kabo', 'Dube', _confirm_new => true))->>'patient_id' AS pat_dupe \gset
SELECT tests.login(:'owner_b', 'aal2');
SELECT public.create_practice('Other Encounter Clinic', 'ZA', 'Main') AS pb \gset
SELECT id AS site_b FROM public.sites WHERE practice_id = :'pb' LIMIT 1 \gset
SELECT (public.register_patient(:'pb', 'Pieter', 'Botha'))->>'patient_id' AS pat_b \gset
SELECT tests.logout();

SELECT tests.add_staff(:'pa', :'doc2', 'clinician') \gset
SELECT tests.add_staff(:'pa', :'nurse', 'nurse') \gset
SELECT tests.add_staff(:'pa', :'reception', 'receptionist') \gset
SELECT tests.add_staff(:'pa', :'manager', 'manager') \gset
SELECT tests.add_staff(:'pa', :'biller', 'biller') \gset
SELECT id AS provider_doc2 FROM public.providers WHERE user_id = :'doc2' \gset
INSERT INTO public.patient_portal_links (practice_id, patient_id, user_id, status, verified_at)
  VALUES (:'pa', :'pat', :'portal_user', 'verified', now());

INSERT INTO public.icd10_codes (code, description) VALUES
  ('J06.9', 'Acute upper respiratory infection, unspecified'),
  ('I10', 'Essential (primary) hypertension'),
  ('E11.9', 'Type 2 diabetes mellitus without complications');
SELECT tests.throws($$ INSERT INTO public.icd10_codes (code, description) VALUES ('not a code', 'x') $$,
  'check constraint', 'ICD-10 codes must look like codes');

-- A booked visit, checked in.
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type, reason_for_visit)
VALUES (:'pa', :'site_a', :'pat', :'provider_a', now() + interval '1 hour', now() + interval '90 minutes', 'in_person', 'Cough');
SELECT id AS appt FROM public.appointments WHERE patient_id = :'pat' \gset

-- Starting an encounter -------------------------------------------------------------
SELECT tests.login(:'owner_id', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'VISIT_NOT_IN_ROOM',
  'a consultation cannot start before the patient has arrived');
SELECT tests.login(:'reception', 'aal2');
SELECT public.set_appointment_status(:'appt', 'checked_in');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'NOT_ALLOWED',
  'reception cannot start a consultation');
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'NOT_ALLOWED',
  'nurses cannot start a consultation');
SELECT tests.login(:'doc2', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'NOT_ALLOWED',
  'another clinician cannot start a consultation for someone else''s visit');
SELECT tests.login(:'owner_id', 'aal1');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'NOT_ALLOWED',
  'clinicians without MFA cannot start a consultation');
SELECT tests.login(:'owner_id', 'aal2');
SELECT public.start_encounter(:'appt') AS enc \gset
SELECT tests.ok((SELECT status = 'open' AND reason = 'Cough' AND patient_id = :'pat' FROM public.encounters WHERE id = :'enc'),
  'starting a consultation opens an encounter with the visit reason');
SELECT tests.is((SELECT status FROM public.appointments WHERE id = :'appt'), 'in_room',
  'starting a consultation calls a checked-in patient into the room');
SELECT tests.throws(format($f$ SELECT public.start_encounter(%L) $f$, :'appt'), 'ENCOUNTER_EXISTS',
  'one encounter per visit');
SELECT tests.throws(format($f$ INSERT INTO public.encounters (practice_id, site_id, patient_id, provider_id) VALUES (%L, %L, %L, %L) $f$,
  :'pa', :'site_a', :'pat', :'provider_a'), 'permission denied', 'encounters are only opened through the functions');
SELECT tests.throws(format($f$ SELECT public.start_walk_in_encounter(%L, %L) $f$, :'pat_b', :'site_b'), 'NOT_ALLOWED',
  'a clinician cannot open an encounter for another practice''s patient');
SELECT public.start_walk_in_encounter(:'pat', :'site_a', 'Walk-in BP check') AS enc_walk \gset
SELECT tests.ok((SELECT appointment_id IS NULL AND provider_id = :'provider_a' FROM public.encounters WHERE id = :'enc_walk'),
  'a walk-in encounter has no visit and belongs to the clinician who opened it');

-- Other site, deactivated staff, unverified clinician.
SELECT tests.create_user('enc-site2-doc@x', '{"role":"doctor","first_name":"Lesego","last_name":"Site","registration_council":"BHPC","registration_number":"ENC-4"}') AS site2_doc \gset
SELECT tests.create_user('enc-gone-doc@x', '{"role":"doctor","first_name":"Gone","last_name":"Doc","registration_council":"BHPC","registration_number":"ENC-5"}') AS gone_doc \gset
SELECT tests.create_user('enc-unverified@x', '{"role":"doctor","first_name":"New","last_name":"Doc","registration_council":"BHPC","registration_number":"ENC-6"}') AS unverified_doc \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'site2_doc', :'gone_doc');
INSERT INTO public.sites (practice_id, name, timezone) VALUES (:'pa', 'Branch', 'Africa/Gaborone') RETURNING id AS site_a2 \gset
SELECT tests.add_staff(:'pa', :'site2_doc', 'clinician', ARRAY[:'site_a2']::uuid[]) \gset
SELECT tests.add_staff(:'pa', :'gone_doc', 'clinician') AS gone_membership \gset
SELECT tests.add_staff(:'pa', :'unverified_doc', 'clinician') \gset
UPDATE public.staff_memberships SET active = false WHERE user_id = :'gone_doc' AND practice_id = :'pa';
SELECT tests.login(:'site2_doc', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_walk_in_encounter(%L, %L) $f$, :'pat', :'site_a'), 'NOT_ALLOWED',
  'a clinician cannot open an encounter at a site they don''t work at');
SELECT tests.is((SELECT count(*)::int FROM public.encounters WHERE site_id = :'site_a'), 0, 'a clinician cannot read encounters at another site');
SELECT tests.login(:'gone_doc', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_walk_in_encounter(%L, %L) $f$, :'pat', :'site_a'), 'NOT_ALLOWED',
  'deactivated staff cannot open encounters');
SELECT tests.login(:'unverified_doc', 'aal2');
SELECT tests.throws(format($f$ SELECT public.start_walk_in_encounter(%L, %L) $f$, :'pat', :'site_a'), 'NOT_ALLOWED',
  'an unverified clinician cannot open encounters');
SELECT tests.anon();
SELECT tests.throws(format($f$ SELECT public.start_walk_in_encounter(%L, %L) $f$, :'pat', :'site_a'), 'permission denied|NOT_SIGNED_IN',
  'anonymous users cannot open encounters');
SELECT tests.logout();

-- Vitals: nurses and clinicians -----------------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, systolic, diastolic, pulse, temperature_c)
VALUES (:'pa', :'enc', :'nurse', 128, 82, 76, 37.1);
SELECT tests.is((SELECT count(*)::int FROM public.encounter_vitals WHERE encounter_id = :'enc'), 1, 'a nurse records vitals');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 400) $f$,
  :'pa', :'enc', :'nurse'), 'check constraint', 'impossible vitals are refused');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, systolic, diastolic) VALUES (%L, %L, %L, 80, 120) $f$,
  :'pa', :'enc', :'nurse'), 'check constraint', 'systolic must be above diastolic');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by) VALUES (%L, %L, %L) $f$,
  :'pa', :'enc', :'nurse'), 'check constraint', 'an empty set of vitals is refused');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 70) $f$,
  :'pa', :'enc', :'owner_id'), 'row-level security', 'vitals are recorded under the signed-in user');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.encounters), 0, 'reception cannot see encounters');
SELECT tests.is((SELECT count(*)::int FROM public.encounter_vitals), 0, 'reception cannot see vitals');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 70) $f$,
  :'pa', :'enc', :'reception'), 'row-level security', 'reception cannot record vitals');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.encounters), 0, 'another practice cannot see encounters');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 70) $f$,
  :'pb', :'enc', :'owner_b'), 'CROSS_PRACTICE_REFERENCE: encounter|row-level security', 'vitals cannot point at another practice''s encounter');

SELECT tests.login(:'biller', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 70) $f$,
  :'pa', :'enc', :'biller'), 'row-level security', 'billers cannot record vitals');
SELECT tests.throws(format($f$ INSERT INTO public.patient_allergies (practice_id, patient_id, substance, recorded_by) VALUES (%L, %L, 'Latex', %L) $f$,
  :'pa', :'pat', :'biller'), 'row-level security', 'billers cannot record allergies');
SELECT tests.is((SELECT count(*)::int FROM public.encounters), 0, 'billers cannot see encounters');

-- Allergies: patient level, never deleted ---------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
INSERT INTO public.patient_allergies (practice_id, patient_id, substance, reaction, severity, recorded_by)
VALUES (:'pa', :'pat', 'Penicillin', 'Rash', 'severe', :'nurse');
SELECT id AS allergy FROM public.patient_allergies WHERE patient_id = :'pat' \gset
UPDATE public.patient_allergies SET status = 'inactive' WHERE id = :'allergy';
SELECT tests.is((SELECT status FROM public.patient_allergies WHERE id = :'allergy'), 'inactive', 'a nurse can mark an allergy inactive');
SELECT tests.throws(format($f$ DELETE FROM public.patient_allergies WHERE id = %L $f$, :'allergy'), 'permission denied|DELETE_NOT_ALLOWED',
  'allergies are never deleted');
UPDATE public.patient_allergies SET status = 'active' WHERE id = :'allergy';
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.patient_allergies), 0, 'reception cannot see allergies');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.patient_allergies (practice_id, patient_id, substance, recorded_by) VALUES (%L, %L, 'Latex', %L) $f$,
  :'pb', :'pat', :'owner_b'), 'CROSS_PRACTICE_REFERENCE: patient', 'allergies cannot point at another practice''s patient');

-- Diagnoses and notes: the encounter's own clinician ---------------------------------
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, created_by) VALUES (%L, %L, 'J06.9', %L) $f$,
  :'pa', :'enc', :'nurse'), 'row-level security', 'nurses cannot diagnose');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, body) VALUES (%L, %L, %L, 'x') $f$,
  :'pa', :'enc', :'nurse'), 'row-level security', 'nurses cannot write clinical notes');
SELECT tests.login(:'doc2', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, created_by) VALUES (%L, %L, 'J06.9', %L) $f$,
  :'pa', :'enc', :'doc2'), 'row-level security', 'another clinician cannot diagnose in someone else''s open encounter');
SELECT tests.login(:'owner_id', 'aal2');
SELECT tests.ok((SELECT count(*) >= 1 FROM public.search_icd10('respiratory') WHERE code = 'J06.9'), 'ICD-10 search finds words in descriptions');
SELECT tests.ok((SELECT count(*) = 1 FROM public.search_icd10('I10')), 'ICD-10 search finds codes');
SELECT tests.ok((SELECT count(*) = 0 FROM public.search_icd10('x')), 'ICD-10 search needs two characters');
INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, is_primary, created_by) VALUES (:'pa', :'enc', 'J06.9', true, :'owner_id');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, is_primary, created_by) VALUES (%L, %L, 'I10', true, %L) $f$,
  :'pa', :'enc', :'owner_id'), 'uq_encounter_primary_diagnosis', 'only one primary diagnosis');
INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, created_by) VALUES (:'pa', :'enc', 'I10', :'owner_id');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, created_by) VALUES (%L, %L, 'Z99.99', %L) $f$,
  :'pa', :'enc', :'owner_id'), 'foreign key', 'diagnoses must use a known ICD-10 code');
UPDATE public.encounters SET treatment_plan = 'Rest, fluids, review in 5 days' WHERE id = :'enc';
SELECT tests.throws(format($f$ UPDATE public.encounters SET status = 'signed', signed_at = now() WHERE id = %L $f$, :'enc'),
  'permission denied', 'encounters are only signed through sign_encounter');
SELECT tests.throws(format($f$ SELECT public.sign_encounter(%L) $f$, :'enc'), 'NOTE_REQUIRED', 'an encounter needs a note before signing');
INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, body) VALUES (:'pa', :'enc', :'owner_id', 'Dry cough for 3 days. Chest clear.');
SELECT id AS note FROM public.encounter_notes WHERE encounter_id = :'enc' \gset
UPDATE public.encounter_notes SET body = 'Dry cough for 3 days. Chest clear. No fever.' WHERE id = :'note';
SELECT tests.throws(format($f$ INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, kind, body, signed_at) VALUES (%L, %L, %L, 'amendment', 'x', now()) $f$,
  :'pa', :'enc', :'owner_id'), 'row-level security|USE_AMEND_ENCOUNTER', 'amendments only through amend_encounter');
SELECT tests.throws(format($f$ UPDATE public.encounter_notes SET signed_at = now() WHERE id = %L $f$, :'note'),
  'USE_SIGN_ENCOUNTER', 'notes are only signed through sign_encounter');
INSERT INTO public.prescriptions (practice_id, site_id, patient_id, provider_id, encounter_id, medication_name, dosage, frequency, duration)
VALUES (:'pa', :'site_a', :'pat', :'provider_a', :'enc', 'Paracetamol', '1 g', 'Every 6 hours', '5 days');
SELECT id AS rx FROM public.prescriptions WHERE encounter_id = :'enc' \gset

SELECT tests.login(:'portal_user');
SELECT tests.is((SELECT count(*)::int FROM public.encounters), 0, 'the portal does not show open encounters');
SELECT tests.is((SELECT count(*)::int FROM public.prescriptions WHERE encounter_id = :'enc'), 0, 'the portal does not show prescriptions of open encounters');

SELECT tests.login(:'doc2', 'aal2');
SELECT tests.throws(format($f$ SELECT public.sign_encounter(%L) $f$, :'enc'), 'NOT_ALLOWED', 'only the encounter''s clinician signs it');
SELECT tests.throws(format($f$ SELECT public.amend_encounter(%L, 'Correction') $f$, :'enc'), 'ENCOUNTER_NOT_SIGNED', 'open encounters are edited, not amended');

-- Signing locks everything --------------------------------------------------------------
SELECT tests.login(:'owner_id', 'aal2');
SELECT public.sign_encounter(:'enc');
SELECT tests.ok((SELECT status = 'signed' AND signed_by = :'owner_id' AND signed_at IS NOT NULL FROM public.encounters WHERE id = :'enc'),
  'signing records who and when');
SELECT tests.ok((SELECT signed_at IS NOT NULL FROM public.encounter_notes WHERE id = :'note'), 'signing signs the notes');
SELECT tests.ok((SELECT count(*) = 1 FROM public.audit_events WHERE action = 'encounters.signed' AND target_id = :'enc'), 'signing is audited');
SELECT tests.throws(format($f$ SELECT public.sign_encounter(%L) $f$, :'enc'), 'ENCOUNTER_SIGNED', 'an encounter is signed once');
UPDATE public.encounters SET treatment_plan = 'changed' WHERE id = :'enc';
SELECT tests.is((SELECT treatment_plan FROM public.encounters WHERE id = :'enc'), 'Rest, fluids, review in 5 days', 'a signed encounter cannot be edited');
UPDATE public.encounter_notes SET body = 'changed' WHERE id = :'note';
SELECT tests.is((SELECT body FROM public.encounter_notes WHERE id = :'note'), 'Dry cough for 3 days. Chest clear. No fever.', 'a signed note cannot be edited');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_diagnoses (practice_id, encounter_id, code, created_by) VALUES (%L, %L, 'E11.9', %L) $f$,
  :'pa', :'enc', :'owner_id'), 'row-level security|ENCOUNTER_SIGNED', 'no diagnoses after signing');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, body) VALUES (%L, %L, %L, 'late') $f$,
  :'pa', :'enc', :'owner_id'), 'row-level security|ENCOUNTER_SIGNED', 'no new notes after signing');
SELECT tests.throws(format($f$ UPDATE public.prescriptions SET dosage = '2 g' WHERE id = %L $f$, :'rx'), 'ENCOUNTER_SIGNED',
  'a prescription from a signed encounter cannot be changed');
SELECT tests.throws(format($f$ INSERT INTO public.prescriptions (practice_id, site_id, patient_id, provider_id, encounter_id, medication_name, dosage, frequency, duration)
  VALUES (%L, %L, %L, %L, %L, 'Ibuprofen', '400 mg', 'Twice daily', '3 days') $f$, :'pa', :'site_a', :'pat', :'provider_a', :'enc'),
  'ENCOUNTER_SIGNED', 'no new prescriptions on a signed encounter');
UPDATE public.prescriptions SET status = 'cancelled' WHERE id = :'rx';
SELECT tests.is((SELECT status FROM public.prescriptions WHERE id = :'rx'), 'cancelled', 'a signed prescription can still be cancelled');
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.encounter_vitals (practice_id, encounter_id, recorded_by, pulse) VALUES (%L, %L, %L, 70) $f$,
  :'pa', :'enc', :'nurse'), 'row-level security|ENCOUNTER_SIGNED', 'no vitals after signing');
SELECT tests.logout();
SELECT tests.throws(format($f$ UPDATE public.encounter_vitals SET pulse = 99 WHERE encounter_id = %L $f$, :'enc'), 'ENCOUNTER_SIGNED',
  'even the database owner cannot change signed vitals');
SELECT tests.throws(format($f$ DELETE FROM public.encounter_diagnoses WHERE encounter_id = %L $f$, :'enc'), 'ENCOUNTER_SIGNED',
  'even the database owner cannot delete signed diagnoses');
SELECT tests.throws(format($f$ DELETE FROM public.encounter_notes WHERE id = %L $f$, :'note'), 'ENCOUNTER_SIGNED',
  'even the database owner cannot delete a signed note');
SELECT tests.throws(format($f$ UPDATE public.encounters SET reason = 'x' WHERE id = %L $f$, :'enc'), 'ENCOUNTER_SIGNED',
  'even the database owner cannot change a signed encounter');
SELECT tests.throws(format($f$ DELETE FROM public.encounters WHERE id = %L $f$, :'enc_walk'), 'DELETE_NOT_ALLOWED',
  'encounters are never deleted');

-- Amendments --------------------------------------------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ SELECT public.amend_encounter(%L, 'Correction') $f$, :'enc'), 'NOT_ALLOWED', 'nurses cannot amend');
SELECT tests.login(:'doc2', 'aal2');
SELECT tests.throws(format($f$ SELECT public.amend_encounter(%L, '  ') $f$, :'enc'), 'REASON_REQUIRED', 'an amendment needs text');
SELECT public.amend_encounter(:'enc', 'Seen again by phone: fever 38.2 since last night.') AS amendment \gset
SELECT tests.ok((SELECT kind = 'amendment' AND author_id = :'doc2' AND signed_at IS NOT NULL FROM public.encounter_notes WHERE id = :'amendment'),
  'an amendment is signed by its author when written');
SELECT tests.is((SELECT count(*)::int FROM public.encounter_notes WHERE encounter_id = :'enc'), 2, 'the original note stays next to the amendment');
SELECT tests.logout();
SELECT tests.ok((SELECT count(*) = 1 FROM public.audit_events WHERE action = 'encounters.amended' AND target_id = :'enc'), 'amendments are audited');
SELECT tests.login(:'doc2', 'aal2');
UPDATE public.encounter_notes SET body = 'changed' WHERE id = :'amendment';
SELECT tests.is((SELECT body FROM public.encounter_notes WHERE id = :'amendment'), 'Seen again by phone: fever 38.2 since last night.',
  'amendments cannot be edited');

-- Portal ---------------------------------------------------------------------------------------
SELECT tests.login(:'portal_user');
SELECT tests.is((SELECT count(*)::int FROM public.encounters), 1, 'the portal shows the patient''s signed encounter');
SELECT tests.is((SELECT count(*)::int FROM public.encounter_diagnoses), 2, 'the portal shows diagnoses of signed encounters');
SELECT tests.is((SELECT count(*)::int FROM public.encounter_notes), 0, 'the portal never shows clinical notes');
SELECT tests.is((SELECT count(*)::int FROM public.encounter_vitals), 0, 'the portal does not show vitals');
SELECT tests.is((SELECT count(*)::int FROM public.prescriptions WHERE encounter_id = :'enc'), 1, 'the portal shows prescriptions of signed encounters');
SELECT tests.is((SELECT count(*)::int FROM public.my_signed_encounters()), 1, 'the portal list holds the signed encounter');
SELECT tests.ok((SELECT jsonb_array_length(diagnoses) = 2 AND diagnoses->0->>'code' = 'J06.9' AND jsonb_array_length(prescriptions) = 1
                 FROM public.my_signed_encounters()), 'the portal list shows diagnoses (primary first) and prescriptions');
SELECT tests.throws(format($f$ SELECT public.encounter_print_details(%L) $f$, :'enc'), 'NOT_ALLOWED', 'patients cannot use the staff print details');
SELECT tests.login(:'doc2', 'aal2');
SELECT tests.ok((SELECT public.encounter_print_details(:'enc')->>'provider_registration_number' = 'ENC-1'), 'print details carry the prescriber''s registration number');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.throws(format($f$ SELECT public.encounter_print_details(%L) $f$, :'enc'), 'NOT_ALLOWED', 'reception cannot print clinical documents');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.my_signed_encounters()), 0, 'staff of another practice get nothing from the portal list');
SELECT tests.login(:'owner_b', 'aal2');
SELECT public.start_walk_in_encounter(:'pat_b', :'site_b') AS enc_b \gset
INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, body) VALUES (:'pb', :'enc_b', :'owner_b', 'Other patient.');
SELECT public.sign_encounter(:'enc_b');
SELECT tests.login(:'portal_user');
SELECT tests.ok((SELECT count(*) = 0 FROM public.encounters WHERE id = :'enc_b'), 'the portal cannot read another patient''s signed encounter');
SELECT tests.ok((SELECT count(*) = 0 FROM public.my_signed_encounters() WHERE id = :'enc_b'), 'the portal list never includes another patient''s encounter');
SELECT tests.anon();
SELECT tests.throws($$ SELECT * FROM public.encounters $$, 'permission denied', 'anonymous users cannot read encounters');
SELECT tests.throws($$ SELECT * FROM public.search_icd10('cough') $$, 'permission denied', 'anonymous users cannot search ICD-10');

-- Documents ------------------------------------------------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
INSERT INTO storage.objects (bucket_id, name) VALUES ('clinical-documents', :'pa' || '/' || :'pat' || '/lab.pdf');
INSERT INTO public.patient_documents (practice_id, patient_id, storage_path, file_name, content_type, size_bytes, uploaded_by)
VALUES (:'pa', :'pat', :'pa' || '/' || :'pat' || '/lab.pdf', 'lab.pdf', 'application/pdf', 2048, :'nurse');
SELECT id AS doc FROM public.patient_documents WHERE patient_id = :'pat' \gset
SELECT tests.throws(format($f$ INSERT INTO storage.objects (bucket_id, name) VALUES ('clinical-documents', %L) $f$, :'pb' || '/' || :'pat_b' || '/x.pdf'),
  'row-level security', 'staff cannot upload into another practice''s folder');
SELECT tests.throws(format($f$ INSERT INTO storage.objects (bucket_id, name) VALUES ('clinical-documents', %L) $f$, :'pa' || '/' || :'pat_b' || '/x.pdf'),
  'row-level security', 'the folder''s patient must belong to the folder''s practice');
SELECT tests.throws(format($f$ INSERT INTO public.patient_documents (practice_id, patient_id, storage_path, file_name, content_type, size_bytes, uploaded_by)
  VALUES (%L, %L, %L, 'a.exe', 'application/x-msdownload', 10, %L) $f$, :'pa', :'pat', :'pa' || '/' || :'pat' || '/a.exe', :'nurse'),
  'check constraint', 'only PDF, JPG and PNG');
SELECT tests.throws(format($f$ INSERT INTO public.patient_documents (practice_id, patient_id, storage_path, file_name, content_type, size_bytes, uploaded_by)
  VALUES (%L, %L, %L, 'big.pdf', 'application/pdf', 10485761, %L) $f$, :'pa', :'pat', :'pa' || '/' || :'pat' || '/big.pdf', :'nurse'),
  'check constraint', 'documents are at most 10 MB');
SELECT tests.throws(format($f$ INSERT INTO public.patient_documents (practice_id, patient_id, encounter_id, storage_path, file_name, content_type, size_bytes, uploaded_by)
  VALUES (%L, %L, %L, %L, 'late.pdf', 'application/pdf', 10, %L) $f$, :'pa', :'pat', :'enc', :'pa' || '/' || :'pat' || '/late.pdf', :'nurse'),
  'row-level security', 'documents cannot be added to a signed encounter');
SELECT tests.is(public.log_document_view(:'doc'), :'pa' || '/' || :'pat' || '/lab.pdf', 'opening a document returns its path');
SELECT tests.logout();
SELECT tests.ok((SELECT count(*) = 1 FROM public.audit_events WHERE action = 'patient_documents.view' AND target_id = :'doc'), 'opening a document is audited');
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ DELETE FROM public.patient_documents WHERE id = %L $f$, :'doc'), 'permission denied|DELETE_NOT_ALLOWED', 'documents are not deleted');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.patient_documents), 0, 'reception cannot see clinical documents');
SELECT tests.is((SELECT count(*)::int FROM storage.objects WHERE bucket_id = 'clinical-documents'), 0, 'reception cannot read clinical files');
SELECT tests.throws(format($f$ SELECT public.log_document_view(%L) $f$, :'doc'), 'NOT_ALLOWED', 'reception cannot open documents');
SELECT tests.login(:'portal_user');
SELECT tests.is((SELECT count(*)::int FROM public.patient_documents), 0, 'the portal does not list clinical documents');
SELECT tests.logout();
SELECT tests.ok((SELECT public = false AND file_size_limit = 10485760 FROM storage.buckets WHERE id = 'clinical-documents'),
  'the clinical-documents bucket is private and limited to 10 MB');

-- Merging patients moves signed records -----------------------------------------------------
SELECT tests.login(:'owner_id', 'aal2');
SELECT public.start_walk_in_encounter(:'pat_dupe', :'site_a') AS enc_dupe \gset
INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, body) VALUES (:'pa', :'enc_dupe', :'owner_id', 'Seen under the duplicate record.');
SELECT public.sign_encounter(:'enc_dupe');
SELECT tests.login(:'manager', 'aal2');
SELECT public.merge_patients(:'pat', :'pat_dupe', 'Same person registered twice');
SELECT tests.logout();
SELECT tests.ok((SELECT patient_id = :'pat' AND status = 'signed' FROM public.encounters WHERE id = :'enc_dupe'),
  'merging moves a signed encounter to the kept patient');

-- Staff encounter list -----------------------------------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.practice_encounters(:'pa')), 3, 'clinical staff list the practice''s encounters');
SELECT tests.is((SELECT count(*)::int FROM public.practice_encounters(:'pa', _open_only => true)), 1, 'the list can show open encounters only');
SELECT tests.is((SELECT status FROM public.practice_encounters(:'pa') LIMIT 1), 'open', 'open encounters come first');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.practice_encounters(:'pa')), 0, 'reception gets no encounters from the list');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.practice_encounters(:'pa')), 0, 'another practice gets no encounters from the list');
SELECT tests.logout();

-- Same-practice integrity --------------------------------------------------------------------
SELECT tests.throws(format($f$ INSERT INTO public.prescriptions (practice_id, site_id, patient_id, provider_id, encounter_id, medication_name, dosage, frequency, duration)
  VALUES (%L, %L, %L, (SELECT id FROM public.providers WHERE practice_id = %L LIMIT 1), %L, 'x', 'x', 'x', 'x') $f$, :'pb', :'site_b', :'pat_b', :'pb', :'enc_walk'),
  'CROSS_PRACTICE_REFERENCE: encounter', 'a prescription cannot point at another practice''s encounter');
SELECT tests.ok((SELECT count(*) = 0 FROM public.audit_events WHERE metadata::text ILIKE '%cough%'),
  'the audit trail does not copy clinical text');
