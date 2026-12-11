-- Patient onboarding practice directory (20261213170000-patient-onboarding.sql).

SELECT tests.create_user('onboarding-doc@x', '{"role":"doctor","first_name":"Naledi","last_name":"Molefe","registration_council":"BHPC","registration_number":"BHPC-ONBOARD"}') AS doc \gset
SELECT tests.create_user('onboarding-hidden-doc@x', '{"role":"doctor","first_name":"Hidden","last_name":"Doctor","registration_council":"BHPC","registration_number":"BHPC-HIDDEN"}') AS hidden_doc \gset
SELECT tests.create_user('onboarding-patient@x', '{"role":"patient","first_name":"Ayanda","last_name":"Dube"}') AS patient \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'doc', :'hidden_doc');

SELECT tests.login(:'doc', 'aal2');
SELECT public.create_practice('Northbridge Family Clinic', 'BW', 'Main site') AS practice \gset
SELECT tests.login(:'hidden_doc', 'aal2');
SELECT public.create_practice('Unverified Care', 'ZA', 'Main site') AS hidden_practice \gset
SELECT tests.logout();
UPDATE public.doctor_verifications SET status = 'pending' WHERE doctor_id = :'hidden_doc';
INSERT INTO public.sites (practice_id, name, timezone, address)
VALUES
  (:'practice', 'Village Branch', 'Africa/Gaborone', '12 Village Road, Gaborone'),
  (:'practice', 'Closed Branch', 'Africa/Gaborone', '99 Closed Road');
UPDATE public.sites SET active = false WHERE practice_id = :'practice' AND name = 'Closed Branch';

SELECT tests.login(:'patient');
SELECT tests.is((SELECT count(*)::int FROM public.list_patient_practices()), 1,
  'the patient directory includes only practices with verified active clinicians');
SELECT tests.ok((SELECT practice_name = 'Northbridge Family Clinic' AND country = 'BW' AND timezone = 'Africa/Gaborone'
  FROM public.list_patient_practices()), 'the directory returns practice name, country and timezone');
SELECT tests.ok((SELECT locations @> '[{"site_name":"Main site"}]'::jsonb
  AND locations @> '[{"site_name":"Village Branch","address":"12 Village Road, Gaborone"}]'::jsonb
  FROM public.list_patient_practices()), 'the directory includes active practice locations and addresses');
SELECT tests.ok((SELECT NOT locations @> '[{"site_name":"Closed Branch"}]'::jsonb
  FROM public.list_patient_practices()), 'inactive locations are not shown to patients');

SELECT tests.login(:'doc', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.list_patient_practices()), 0,
  'non-patient accounts cannot use the patient directory');

SELECT tests.anon();
SELECT tests.throws($$ SELECT * FROM public.list_patient_practices() $$,
  'permission denied', 'anonymous visitors cannot list patient-onboarding practices');
