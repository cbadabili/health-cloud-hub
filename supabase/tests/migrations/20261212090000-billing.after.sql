DO $$
BEGIN
  IF (SELECT string_agg(status, ',' ORDER BY invoice_number) FROM public.invoices WHERE practice_id = 'b0000000-0000-4000-8000-000000000003') <> 'issued,issued,paid'
     OR (SELECT last_invoice FROM public.invoice_counters WHERE practice_id = 'b0000000-0000-4000-8000-000000000003') <> 42
     OR public.invoice_balance('b0000000-0000-4000-8000-000000000012') <> 0
     OR public.invoice_balance('b0000000-0000-4000-8000-000000000010') <> 100 THEN
    RAISE EXCEPTION 'not ok - billing migration converts legacy statuses and continues numbering';
  END IF;
  RAISE NOTICE 'ok - billing migration converts legacy statuses, keeps legacy paid invoices settled and continues numbering after INV-000042';
END $$;

SET session_replication_role = replica;
DELETE FROM public.invoice_counters WHERE practice_id = 'b0000000-0000-4000-8000-000000000003';
DELETE FROM public.audit_events WHERE practice_id = 'b0000000-0000-4000-8000-000000000003';
DELETE FROM public.invoices WHERE practice_id = 'b0000000-0000-4000-8000-000000000003';
DELETE FROM public.patients WHERE id = 'b0000000-0000-4000-8000-000000000007';
DELETE FROM public.providers WHERE id = 'b0000000-0000-4000-8000-000000000006';
DELETE FROM public.staff_memberships WHERE id = 'b0000000-0000-4000-8000-000000000005';
DELETE FROM public.practices WHERE id = 'b0000000-0000-4000-8000-000000000003';
DELETE FROM public.tenants WHERE id = 'b0000000-0000-4000-8000-000000000002';
DELETE FROM auth.users WHERE id = 'b0000000-0000-4000-8000-000000000001';
SET session_replication_role = origin;
