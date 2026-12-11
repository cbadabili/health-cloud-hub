-- Lovable Cloud hardening (drizzle 0012): only practice staff and platform admins read ICD-10 codes,
-- and has_role runs with an empty search_path.
SELECT tests.create_user('icd-owner@x', '{"role":"doctor","first_name":"Neo","last_name":"Kgosi","registration_council":"BHPC","registration_number":"ICD-1"}') AS owner_id \gset
SELECT tests.create_user('icd-outsider@x') AS outsider \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id = :'owner_id';
INSERT INTO public.icd10_codes (code, description) VALUES ('J06.9', 'Acute upper respiratory infection, unspecified')
  ON CONFLICT DO NOTHING;

SELECT tests.login(:'owner_id', 'aal2');
SELECT public.create_practice('ICD Clinic', 'BW', 'Main') AS pa \gset
SELECT tests.ok((SELECT count(*) FROM public.icd10_codes WHERE code = 'J06.9') = 1, 'practice staff read ICD-10 codes');

SELECT tests.login(:'outsider');
SELECT tests.ok((SELECT count(*) FROM public.icd10_codes) = 0, 'a signed-in user outside any practice reads no ICD-10 codes');
SELECT tests.logout();

SELECT tests.ok(
  (SELECT 'search_path=""' = ANY (proconfig) FROM pg_proc WHERE oid = 'public.has_role(uuid, public.app_role)'::regprocedure),
  'has_role runs with an empty search_path');
