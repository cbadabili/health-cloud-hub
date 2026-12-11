-- Platform stats are available to super admins as aggregates only.
SELECT tests.create_user('platform-admin@x') AS platform_admin \gset
SELECT tests.create_user('clinician@x', '{"role":"doctor"}') AS clinician \gset
SELECT tests.create_user('pending-doctor@x', '{"role":"doctor"}') AS pending_doctor \gset
SELECT tests.create_user('portal-patient@x', '{"role":"patient"}') AS portal_patient \gset
SELECT tests.create_user('practice-staff@x') AS practice_staff \gset

INSERT INTO public.user_roles (user_id, role)
VALUES (:'platform_admin', 'super_admin');
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id = :'clinician';
UPDATE public.doctor_verifications SET status = 'pending' WHERE doctor_id = :'pending_doctor';

INSERT INTO public.tenants (name, country) VALUES ('Stats BW', 'BW') RETURNING id AS tenant_bw \gset
INSERT INTO public.tenants (name, country) VALUES ('Stats ZA', 'ZA') RETURNING id AS tenant_za \gset
INSERT INTO public.practices (tenant_id, name, country, currency, timezone)
VALUES (:'tenant_bw', 'Stats Botswana Practice', 'BW', 'BWP', 'Africa/Gaborone')
RETURNING id AS practice_bw \gset
INSERT INTO public.practices (tenant_id, name, country, currency, timezone)
VALUES (:'tenant_za', 'Stats South Africa Practice', 'ZA', 'ZAR', 'Africa/Johannesburg')
RETURNING id AS practice_za \gset

SELECT tests.add_staff(:'practice_bw', :'clinician', 'clinician') AS clinician_membership \gset
SELECT tests.add_staff(:'practice_bw', :'practice_staff', 'nurse') AS nurse_membership \gset
SELECT tests.add_staff(:'practice_za', :'practice_staff', 'receptionist') AS inactive_membership \gset
UPDATE public.staff_memberships SET active = false WHERE id = :'inactive_membership';

SELECT id AS provider_id FROM public.providers WHERE user_id = :'clinician' AND practice_id = :'practice_bw' \gset
INSERT INTO public.patients (practice_id, first_name, last_name)
VALUES (:'practice_bw', 'Portal', 'Patient')
RETURNING id AS patient_id \gset
INSERT INTO public.medical_records (practice_id, patient_id, provider_id, diagnosis, consultation_notes)
VALUES (:'practice_bw', :'patient_id', :'provider_id', 'Test diagnosis', 'Test clinical note');
INSERT INTO public.patient_portal_links (practice_id, patient_id, user_id, status, verified_by, verified_at)
VALUES (:'practice_bw', :'patient_id', :'portal_patient', 'verified', :'clinician', now());

SELECT tests.is((SELECT count(*)::integer FROM public.patients), 1, 'test fixture contains a patient row');
SELECT tests.is((SELECT count(*)::integer FROM public.medical_records), 1, 'test fixture contains a clinical row');

-- A second clinician who only appears on an invoice (e.g. no longer takes bookings).
SELECT tests.create_user('billing-doctor@x', '{"role":"doctor"}') AS billing_doctor \gset
SELECT tests.add_staff(:'practice_bw', :'billing_doctor', 'clinician') AS billing_membership \gset
SELECT id AS billing_provider FROM public.providers WHERE user_id = :'billing_doctor' AND practice_id = :'practice_bw' \gset
INSERT INTO public.invoices (practice_id, patient_id, provider_id, amount, invoice_number, status)
VALUES (:'practice_bw', :'patient_id', :'billing_provider', 250, 'INV-STATS-1', 'issued');

SELECT tests.login(:'platform_admin');
SELECT tests.is((public.platform_stats()->'practices_by_country'->>'BW')::integer, 1, 'super admin gets the Botswana practice count');
SELECT tests.is((public.platform_stats()->'practices_by_country'->>'ZA')::integer, 1, 'super admin gets the South Africa practice count');
SELECT tests.is((public.platform_stats()->>'active_staff_memberships')::integer, 3, 'only active staff memberships are counted');
SELECT tests.is((public.platform_stats()->>'pending_doctor_verifications')::integer, 1, 'pending doctor verifications are counted (the billing doctor is still not_submitted)');
SELECT tests.is((public.platform_stats()->>'approved_doctor_verifications')::integer, 1, 'approved doctor verifications are counted');
SELECT tests.is((SELECT count(*)::integer FROM public.patients), 0, 'super admin cannot read patient rows');
SELECT tests.is((SELECT count(*)::integer FROM public.medical_records), 0, 'super admin cannot read clinical rows');

SELECT tests.login(:'clinician', 'aal2');
SELECT tests.throws('SELECT public.platform_stats()', 'NOT_ALLOWED', 'clinician cannot read platform stats');
SELECT tests.is((SELECT count(*)::integer FROM public.my_portal_provider_details()), 0, 'provider details are not exposed without a portal link');
SELECT tests.login(:'portal_patient');
SELECT tests.is((SELECT count(*)::integer FROM public.my_portal_provider_details()), 2, 'portal user gets provider details for linked clinical rows and invoices');
SELECT tests.is((SELECT timezone FROM public.my_portal_provider_details() WHERE provider_id = :'provider_id'), 'Africa/Gaborone', 'portal provider details include the practice timezone');
SELECT tests.ok(EXISTS (SELECT 1 FROM public.my_portal_provider_details() WHERE provider_id = :'billing_provider'), 'a doctor seen only on an invoice is named on the portal');
SELECT tests.throws('SELECT public.platform_stats()', 'NOT_ALLOWED', 'patient cannot read platform stats');
SELECT tests.anon();
SELECT tests.throws('SELECT public.platform_stats()', 'permission denied|NOT_ALLOWED', 'anonymous caller cannot read platform stats');
SELECT tests.throws('SELECT * FROM public.my_portal_provider_details()', 'permission denied', 'anonymous caller cannot read portal provider details');
