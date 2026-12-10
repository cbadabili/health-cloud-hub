-- Seed one legacy visit before the front-desk migration so the migration runner
-- can assert that its data conversion and ends_at backfill work on an upgrade.
SET session_replication_role = replica;

INSERT INTO auth.users (id, email) VALUES ('f0000000-0000-4000-8000-000000000001', 'front-desk-migration@x');
INSERT INTO public.tenants (id, name, country)
VALUES ('f0000000-0000-4000-8000-000000000002', 'Migration fixture', 'BW');
INSERT INTO public.practices (id, tenant_id, name, country, currency, timezone)
VALUES ('f0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000002', 'Migration fixture', 'BW', 'BWP', 'Africa/Gaborone');
INSERT INTO public.sites (id, practice_id, name, timezone)
VALUES ('f0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000003', 'Main', 'Africa/Gaborone');
INSERT INTO public.staff_memberships (id, practice_id, user_id, role)
VALUES ('f0000000-0000-4000-8000-000000000005', 'f0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000001', 'clinician');
INSERT INTO public.providers (id, practice_id, membership_id, user_id, display_name)
VALUES ('f0000000-0000-4000-8000-000000000006', 'f0000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000005', 'f0000000-0000-4000-8000-000000000001', 'Migration fixture');
INSERT INTO public.patients (id, practice_id, first_name, last_name)
VALUES ('f0000000-0000-4000-8000-000000000007', 'f0000000-0000-4000-8000-000000000003', 'Migration', 'Fixture');
INSERT INTO public.appointments (id, practice_id, site_id, patient_id, provider_id, appointment_date, appointment_type, status)
VALUES ('f0000000-0000-4000-8000-000000000008', 'f0000000-0000-4000-8000-000000000003',
        'f0000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000007',
        'f0000000-0000-4000-8000-000000000006', now() + interval '3 days', 'in_person', 'scheduled');

SET session_replication_role = origin;
