-- Seed legacy invoices before the billing migration so the runner can assert the
-- status conversion and that numbering continues after existing INV- numbers.
SET session_replication_role = replica;
INSERT INTO auth.users (id, email) VALUES ('b0000000-0000-4000-8000-000000000001', 'billing-migration@x');
INSERT INTO public.tenants (id, name, country) VALUES ('b0000000-0000-4000-8000-000000000002', 'Billing fixture', 'BW');
INSERT INTO public.practices (id, tenant_id, name, country, currency, timezone)
VALUES ('b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'Billing fixture', 'BW', 'BWP', 'Africa/Gaborone');
INSERT INTO public.staff_memberships (id, practice_id, user_id, role)
VALUES ('b0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'clinician');
INSERT INTO public.providers (id, practice_id, membership_id, user_id, display_name)
VALUES ('b0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'Billing fixture');
INSERT INTO public.patients (id, practice_id, first_name, last_name)
VALUES ('b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000003', 'Billing', 'Fixture');
INSERT INTO public.invoices (id, practice_id, patient_id, provider_id, invoice_number, amount, status) VALUES
  ('b0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000006', 'INV-000041', 100, 'pending'),
  ('b0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000006', 'INV-000042', 100, 'overdue'),
  ('b0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000006', 'OLD-7', 100, 'paid');
SET session_replication_role = origin;
