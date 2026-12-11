-- Increment 4: billing, payments and the cashier.
SELECT tests.create_user('bill-owner@x', '{"role":"doctor","first_name":"Naledi","last_name":"Bill","registration_council":"BHPC","registration_number":"BILL-1"}') AS owner_id \gset
SELECT tests.create_user('bill-owner-b@x', '{"role":"doctor","first_name":"Pieter","last_name":"Bill","registration_council":"HPCSA","registration_number":"BILL-2"}') AS owner_b \gset
SELECT tests.create_user('bill-reception@x') AS reception \gset
SELECT tests.create_user('bill-biller@x') AS biller \gset
SELECT tests.create_user('bill-manager@x') AS manager \gset
SELECT tests.create_user('bill-nurse@x') AS nurse \gset
SELECT tests.create_user('bill-portal@x') AS portal_user \gset
UPDATE public.doctor_verifications SET status = 'approved' WHERE doctor_id IN (:'owner_id', :'owner_b');

SELECT tests.login(:'owner_id', 'aal2');
SELECT public.create_practice('Billing Clinic', 'BW', 'Main') AS pa \gset
SELECT id AS site_a FROM public.sites WHERE practice_id = :'pa' LIMIT 1 \gset
SELECT (public.register_patient(:'pa', 'Kabo', 'Dube'))->>'patient_id' AS pat \gset
SELECT tests.login(:'owner_b', 'aal2');
SELECT public.create_practice('Other Billing Clinic', 'ZA', 'Main') AS pb \gset
SELECT id AS site_b FROM public.sites WHERE practice_id = :'pb' LIMIT 1 \gset
SELECT (public.register_patient(:'pb', 'Pieter', 'Botha'))->>'patient_id' AS pat_b \gset
SELECT tests.logout();
SELECT tests.add_staff(:'pa', :'reception', 'receptionist') \gset
SELECT tests.add_staff(:'pa', :'biller', 'biller') \gset
SELECT tests.add_staff(:'pa', :'manager', 'manager') \gset
SELECT tests.add_staff(:'pa', :'nurse', 'nurse') \gset
INSERT INTO public.patient_portal_links (practice_id, patient_id, user_id, status, verified_at)
  VALUES (:'pa', :'pat', :'portal_user', 'verified', now());

-- Price list ----------------------------------------------------------------------------------
SELECT tests.login(:'biller', 'aal2');
INSERT INTO public.tariff_items (practice_id, code, description, unit_price) VALUES (:'pa', 'CONS', 'GP consultation', 450.00);
INSERT INTO public.tariff_items (practice_id, code, description, unit_price) VALUES (:'pa', 'INJ', 'Injection', 85.50);
SELECT id AS t_cons FROM public.tariff_items WHERE code = 'CONS' \gset
SELECT tests.throws(format($f$ INSERT INTO public.tariff_items (practice_id, code, description, unit_price) VALUES (%L, 'CONS', 'Again', 1) $f$, :'pa'),
  'duplicate key', 'tariff codes are unique per practice');
SELECT tests.throws(format($f$ INSERT INTO public.tariff_items (practice_id, code, description, unit_price) VALUES (%L, 'NEG', 'Negative', -1) $f$, :'pa'),
  'check constraint', 'prices cannot be negative');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.tariff_items), 2, 'reception reads the price list');
SELECT tests.throws(format($f$ INSERT INTO public.tariff_items (practice_id, code, description, unit_price) VALUES (%L, 'X', 'X', 1) $f$, :'pa'),
  'row-level security', 'reception cannot change the price list');
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.tariff_items), 0, 'nurses do not see the price list');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.tariff_items WHERE practice_id = :'pa'), 0, 'another practice does not see the price list');

-- Drafts ------------------------------------------------------------------------------------------
SELECT tests.login(:'nurse', 'aal2');
SELECT tests.throws(format($f$ SELECT public.create_invoice(%L, %L) $f$, :'pat', :'site_a'), 'NOT_ALLOWED', 'nurses cannot bill');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.throws(format($f$ SELECT public.create_invoice(%L, %L) $f$, :'pat', :'site_a'), 'NOT_ALLOWED', 'another practice cannot bill our patient');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.throws(format($f$ INSERT INTO public.invoices (practice_id, patient_id, invoice_number, amount) VALUES (%L, %L, 'X-1', 1) $f$, :'pa', :'pat'),
  'permission denied', 'invoices are only created through create_invoice');
SELECT public.create_invoice(:'pat', :'site_a', _idempotency_key => 'key-invoice-0001') AS inv \gset
SELECT tests.is(public.create_invoice(:'pat', :'site_a', _idempotency_key => 'key-invoice-0001'), :'inv'::uuid,
  'creating an invoice twice with the same key returns the same draft');
SELECT tests.ok((SELECT status = 'draft' AND invoice_number IS NULL AND amount = 0 FROM public.invoices WHERE id = :'inv'), 'a new invoice is an empty, unnumbered draft');
SELECT tests.throws(format($f$ SELECT public.issue_invoice(%L) $f$, :'inv'), 'INVOICE_EMPTY', 'an empty invoice cannot be issued');
INSERT INTO public.invoice_lines (practice_id, invoice_id, tariff_item_id, code, description, quantity, unit_price)
VALUES (:'pa', :'inv', :'t_cons', 'CONS', 'GP consultation', 1, 450.00);
INSERT INTO public.invoice_lines (practice_id, invoice_id, code, description, quantity, unit_price)
VALUES (:'pa', :'inv', 'INJ', 'Injection', 2, 85.50);
SELECT tests.is((SELECT amount FROM public.invoices WHERE id = :'inv'), 621.00::numeric, 'the draft total follows its lines');
UPDATE public.invoices SET medical_aid_scheme = 'BOMaid', member_number = '123456' WHERE id = :'inv';
SELECT tests.throws(format($f$ UPDATE public.invoices SET amount = 1 WHERE id = %L $f$, :'inv'), 'permission denied', 'the total cannot be typed in');
SELECT tests.throws(format($f$ INSERT INTO public.invoice_lines (practice_id, invoice_id, description, unit_price) VALUES (%L, %L, 'x', 1) $f$, :'pb', :'inv'),
  'CROSS_PRACTICE_REFERENCE: invoice|row-level security', 'a line cannot belong to another practice');

-- Issuing locks the invoice and numbers it -------------------------------------------------
SELECT tests.is(public.issue_invoice(:'inv'), 'INV-000001', 'issuing gives the first number');
SELECT tests.is(public.issue_invoice(:'inv'), 'INV-000001', 'issuing twice keeps the same number');
SELECT tests.ok((SELECT status = 'issued' AND issued_by = :'reception' AND issued_at IS NOT NULL FROM public.invoices WHERE id = :'inv'), 'issuing records who and when');
UPDATE public.tariff_items SET unit_price = 999 WHERE id = :'t_cons';
SELECT tests.is((SELECT unit_price FROM public.invoice_lines WHERE invoice_id = :'inv' AND code = 'CONS'), 450.00::numeric,
  'lines keep the price used, whatever the price list says later');
SELECT tests.throws(format($f$ INSERT INTO public.invoice_lines (practice_id, invoice_id, description, unit_price) VALUES (%L, %L, 'late', 1) $f$, :'pa', :'inv'),
  'INVOICE_LOCKED', 'no lines can be added after issuing');
UPDATE public.invoices SET member_number = '999' WHERE id = :'inv';
SELECT tests.is((SELECT member_number FROM public.invoices WHERE id = :'inv'), '123456', 'an issued invoice cannot be edited');
SELECT tests.logout();
SELECT tests.throws(format($f$ UPDATE public.invoice_lines SET unit_price = 1 WHERE invoice_id = %L $f$, :'inv'), 'INVOICE_LOCKED',
  'even the database owner cannot change lines of an issued invoice');
SELECT tests.throws(format($f$ UPDATE public.invoices SET amount = 1 WHERE id = %L $f$, :'inv'), 'INVOICE_LOCKED',
  'even the database owner cannot change an issued invoice');
SELECT tests.throws(format($f$ DELETE FROM public.invoices WHERE id = %L $f$, :'inv'), 'DELETE_NOT_ALLOWED', 'invoices are never deleted');
SELECT tests.ok((SELECT count(*) = 1 FROM public.audit_events WHERE action = 'invoices.issued' AND target_id = :'inv'), 'issuing is audited');

-- Payments and the cashier ---------------------------------------------------------------------
SELECT tests.login(:'reception', 'aal2');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 100, 'cash') $f$, :'inv'), 'CASHIER_SESSION_REQUIRED', 'cash needs an open cashier session');
SELECT public.open_cashier_session(:'site_a', 200) AS sess \gset
SELECT tests.is(public.open_cashier_session(:'site_a', 50), :'sess'::uuid, 'opening a second drawer returns the open one');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 700, 'cash') $f$, :'inv'), 'AMOUNT_EXCEEDS_BALANCE', 'no overpayment');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 10.555, 'cash') $f$, :'inv'), 'INVALID_AMOUNT', 'amounts are in cents');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 10, 'bitcoin') $f$, :'inv'), 'INVALID_METHOD', 'unknown payment methods are refused');
SELECT public.record_payment(:'inv', 300, 'cash', NULL, 'key-payment-0001') AS pay1 \gset
SELECT tests.is(public.record_payment(:'inv', 300, 'cash', NULL, 'key-payment-0001'), :'pay1'::uuid, 'a repeated payment with the same key is recorded once');
SELECT tests.is((SELECT count(*)::int FROM public.payments WHERE invoice_id = :'inv'), 1, 'only one payment row exists');
SELECT tests.ok((SELECT status = 'part_paid' FROM public.invoices WHERE id = :'inv') AND public.invoice_balance(:'inv') = 321, 'a partial payment leaves a balance');
SELECT tests.ok((SELECT receipt_number = 'RC-000001' AND cashier_session_id = :'sess' FROM public.payments WHERE id = :'pay1'), 'payments get a receipt number and a session');
SELECT public.record_payment(:'inv', 121, 'card', 'POS 8812') AS pay2 \gset
SELECT tests.throws(format($f$ UPDATE public.payments SET amount = 1 WHERE id = %L $f$, :'pay1'), 'permission denied', 'payments cannot be edited');
SELECT tests.throws(format($f$ SELECT public.void_payment(%L, 'Wrong amount') $f$, :'pay2'), 'NOT_ALLOWED', 'reception cannot void payments');
SELECT tests.login(:'manager', 'aal2');
SELECT tests.throws(format($f$ SELECT public.void_payment(%L, '') $f$, :'pay2'), 'REASON_REQUIRED', 'voiding needs a reason');
SELECT public.void_payment(:'pay2', 'Card payment reversed by the bank');
SELECT tests.ok((SELECT voided_at IS NOT NULL FROM public.payments WHERE id = :'pay2') AND public.invoice_balance(:'inv') = 321, 'a voided payment no longer counts');
SELECT tests.throws(format($f$ SELECT public.void_payment(%L, 'again') $f$, :'pay2'), 'ALREADY_VOIDED', 'a payment is voided once');
SELECT tests.login(:'reception', 'aal2');
SELECT public.record_payment(:'inv', 321, 'eft', 'FNB ref 55') AS pay3 \gset
SELECT tests.ok((SELECT status = 'paid' AND paid_date IS NOT NULL FROM public.invoices WHERE id = :'inv') AND public.invoice_balance(:'inv') = 0, 'paying the balance marks the invoice paid');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 1, 'cash') $f$, :'inv'), 'INVOICE_NOT_PAYABLE', 'a paid invoice takes no more payments');
SELECT tests.ok((public.cashier_session_summary(:'sess')->>'expected_cash')::numeric = 500, 'the drawer expects the float plus cash taken');
SELECT tests.ok((public.close_cashier_session(:'sess', 480, 'Short by 20')->>'variance')::numeric = -20, 'closing records the difference');
SELECT tests.throws(format($f$ SELECT public.close_cashier_session(%L, 480) $f$, :'sess'), 'SESSION_CLOSED', 'a session closes once');
SELECT tests.throws(format($f$ UPDATE public.cashier_sessions SET counted_cash = 500 WHERE id = %L $f$, :'sess'), 'permission denied', 'a closed session cannot be edited');
SELECT tests.login(:'manager', 'aal2');
SELECT tests.throws(format($f$ SELECT public.void_payment(%L, 'Mistake') $f$, :'pay1'), 'SESSION_CLOSED', 'cash in a closed session cannot be voided');
SELECT tests.ok((SELECT (public.cashier_daily_summary(:'pa', CURRENT_DATE)->'payments_by_method'->>'cash')::numeric = 300
                   AND (public.cashier_daily_summary(:'pa', CURRENT_DATE)->>'invoices_issued')::int = 1
                   AND jsonb_array_length(public.cashier_daily_summary(:'pa', CURRENT_DATE)->'sessions') = 1),
  'the daily summary shows payments by method, invoices and sessions');
SELECT tests.login(:'reception', 'aal2');
SELECT tests.throws(format($f$ SELECT public.cashier_daily_summary(%L, CURRENT_DATE) $f$, :'pa'), 'NOT_ALLOWED', 'only owners and managers see the daily summary');

-- Credit notes and cancelling ---------------------------------------------------------------
SELECT public.create_invoice(:'pat', :'site_a') AS inv2 \gset
INSERT INTO public.invoice_lines (practice_id, invoice_id, code, description, unit_price) VALUES (:'pa', :'inv2', 'CONS', 'GP consultation', 450);
SELECT tests.is(public.issue_invoice(:'inv2'), 'INV-000002', 'numbers follow on');
SELECT tests.throws(format($f$ SELECT public.credit_invoice(%L, 50, 'Discount') $f$, :'inv2'), 'NOT_ALLOWED', 'reception cannot credit');
SELECT tests.login(:'manager', 'aal2');
SELECT public.credit_invoice(:'inv2', 50, 'Pensioner discount') AS cn1 \gset
SELECT tests.ok((SELECT credit_number = 'CN-000001' FROM public.credit_notes WHERE id = :'cn1') AND public.invoice_balance(:'inv2') = 400, 'a credit note reduces the balance');
SELECT tests.throws(format($f$ SELECT public.credit_invoice(%L, 500, 'Too much') $f$, :'inv2'), 'AMOUNT_EXCEEDS_BALANCE', 'credit cannot exceed the balance');
SELECT public.credit_invoice(:'inv2', 400, 'Billed in error');
SELECT tests.ok((SELECT status = 'cancelled' AND cancelled_reason = 'Billed in error' FROM public.invoices WHERE id = :'inv2'), 'crediting the whole balance cancels the invoice');
SELECT tests.logout();
SELECT tests.ok((SELECT count(*) = 2 FROM public.audit_events WHERE action = 'invoices.credited' AND target_id = :'inv2'), 'credits are audited');

-- Discarding a draft; billing a visit ------------------------------------------------------
SELECT tests.login(:'biller', 'aal2');
SELECT public.create_invoice(:'pat', :'site_a') AS inv3 \gset
SELECT public.discard_draft_invoice(:'inv3');
SELECT tests.ok((SELECT status = 'cancelled' AND invoice_number IS NULL FROM public.invoices WHERE id = :'inv3'), 'a discarded draft is cancelled, not deleted, and uses no number');
SELECT tests.is((SELECT count(*)::int FROM public.practice_invoices(:'pa') WHERE id = :'inv3'), 0, 'discarded drafts are hidden from the list');
SELECT tests.logout();
INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at, appointment_type)
VALUES (:'pa', :'site_a', :'pat', (SELECT id FROM public.providers WHERE practice_id = :'pa' LIMIT 1), now() + interval '2 hours', now() + interval '150 minutes', 'in_person')
RETURNING id AS appt \gset
SELECT tests.login(:'reception', 'aal2');
SELECT public.invoice_for_appointment(:'appt') AS inv4 \gset
SELECT tests.is(public.invoice_for_appointment(:'appt'), :'inv4'::uuid, 'billing the same visit again opens the same invoice');
SELECT tests.ok((SELECT appointment_id = :'appt' AND provider_id IS NOT NULL FROM public.invoices WHERE id = :'inv4'), 'a visit invoice records the visit and provider');
SELECT tests.is((SELECT count(*)::int FROM public.practice_invoices(:'pa', 'unpaid')), 0, 'the unpaid filter skips drafts and settled invoices');

-- Portal ------------------------------------------------------------------------------------------
SELECT tests.login(:'portal_user');
SELECT tests.is((SELECT count(*)::int FROM public.invoices WHERE status = 'draft'), 0, 'the portal never sees drafts');
SELECT tests.is((SELECT count(*)::int FROM public.my_invoices()), 2, 'the portal lists issued invoices');
SELECT tests.ok((SELECT balance = 0 AND status = 'paid' FROM public.my_invoices() WHERE invoice_number = 'INV-000001'), 'the portal shows the balance');
SELECT tests.ok((public.invoice_print_details(:'inv')->>'invoice_number') = 'INV-000001', 'patients can print their own issued invoice');
SELECT tests.throws(format($f$ SELECT public.invoice_print_details(%L) $f$, :'inv4'), 'NOT_ALLOWED', 'patients cannot print drafts');
SELECT tests.is((SELECT count(*)::int FROM public.payments), 0, 'the portal does not read payment rows directly');
-- A doctor the patient has only a draft invoice with is not named in the portal.
SELECT tests.logout();
SELECT tests.create_user('bill-locum@x') AS locum \gset
SELECT tests.add_staff(:'pa', :'locum', 'clinician') AS locum_membership \gset
UPDATE public.providers SET display_name = 'Dr Locum' WHERE membership_id = :'locum_membership' RETURNING id AS locum_provider \gset
INSERT INTO public.invoices (practice_id, site_id, patient_id, provider_id, status, amount)
  VALUES (:'pa', :'site_a', :'pat', :'locum_provider', 'draft', 0);
SELECT tests.login(:'portal_user');
SELECT tests.is((SELECT count(*)::int FROM public.my_portal_provider_details() WHERE display_name = 'Dr Locum'), 0,
  'a provider named only on a draft invoice is not shown in the portal');
SELECT tests.login(:'owner_b', 'aal2');
SELECT tests.is((SELECT count(*)::int FROM public.invoices WHERE practice_id = :'pa'), 0, 'another practice cannot read our invoices');
SELECT tests.is((SELECT count(*)::int FROM public.practice_invoices(:'pa')), 0, 'another practice gets nothing from the invoice list');
SELECT tests.throws(format($f$ SELECT public.invoice_print_details(%L) $f$, :'inv'), 'NOT_ALLOWED', 'another practice cannot print our invoice');
SELECT tests.anon();
SELECT tests.throws($$ SELECT * FROM public.payments $$, 'permission denied', 'anonymous users cannot read payments');
SELECT tests.throws(format($f$ SELECT public.record_payment(%L, 1, 'cash') $f$, :'inv'), 'permission denied', 'anonymous users cannot take payments');
SELECT tests.logout();

-- Printing ---------------------------------------------------------------------------------------
SELECT tests.login(:'biller', 'aal2');
SELECT tests.ok((SELECT jsonb_array_length(d->'lines') = 2 AND jsonb_array_length(d->'payments') = 3 AND (d->>'balance')::numeric = 0
                   AND d->>'medical_aid_scheme' = 'BOMaid'
                 FROM (SELECT public.invoice_print_details(:'inv') AS d) x),
  'print details carry lines, payments (voided ones marked), balance and medical aid');

-- Merging a duplicate patient moves issued invoices without unlocking them -----------------
SELECT tests.login(:'reception', 'aal2');
SELECT (public.register_patient(:'pa', 'Kabo', 'Dube', _confirm_new => true))->>'patient_id' AS pat_dupe \gset
SELECT public.create_invoice(:'pat_dupe', :'site_a') AS inv_dupe \gset
INSERT INTO public.invoice_lines (practice_id, invoice_id, description, unit_price) VALUES (:'pa', :'inv_dupe', 'Visit', 100);
SELECT public.issue_invoice(:'inv_dupe');
SELECT tests.login(:'manager', 'aal2');
SELECT public.merge_patients(:'pat', :'pat_dupe', 'Registered twice');
SELECT tests.logout();
SELECT tests.ok((SELECT patient_id = :'pat' AND status = 'issued' AND amount = 100 FROM public.invoices WHERE id = :'inv_dupe'),
  'merging patients moves an issued invoice and leaves it unchanged');
