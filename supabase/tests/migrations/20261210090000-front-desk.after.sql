DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.appointments
    WHERE id = 'f0000000-0000-4000-8000-000000000008'
      AND status = 'booked'
      AND ends_at = appointment_date + interval '30 minutes'
  ) THEN
    RAISE EXCEPTION 'not ok - front desk migration converts legacy scheduled visits and backfills ends_at';
  END IF;
  RAISE NOTICE 'ok - front desk migration converts legacy scheduled visits and backfills ends_at';
END $$;

SET session_replication_role = replica;
DELETE FROM public.audit_events WHERE practice_id = 'f0000000-0000-4000-8000-000000000003';
DELETE FROM public.appointments WHERE id = 'f0000000-0000-4000-8000-000000000008';
DELETE FROM public.patients WHERE id = 'f0000000-0000-4000-8000-000000000007';
DELETE FROM public.providers WHERE id = 'f0000000-0000-4000-8000-000000000006';
DELETE FROM public.staff_memberships WHERE id = 'f0000000-0000-4000-8000-000000000005';
DELETE FROM public.sites WHERE id = 'f0000000-0000-4000-8000-000000000004';
DELETE FROM public.practices WHERE id = 'f0000000-0000-4000-8000-000000000003';
DELETE FROM public.tenants WHERE id = 'f0000000-0000-4000-8000-000000000002';
DELETE FROM auth.users WHERE id = 'f0000000-0000-4000-8000-000000000001';
SET session_replication_role = origin;
