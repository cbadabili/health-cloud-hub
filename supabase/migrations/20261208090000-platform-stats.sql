-- Expose small platform aggregates to super admins without granting access to
-- practice, patient, appointment, billing, or clinical rows.
CREATE OR REPLACE FUNCTION public.platform_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  totals jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;

  SELECT jsonb_build_object(
    'practices_by_country', coalesce((
      SELECT jsonb_object_agg(country_counts.country, country_counts.practice_count)
      FROM (
        SELECT p.country::text AS country, count(*)::integer AS practice_count
        FROM public.practices AS p
        GROUP BY p.country
      ) AS country_counts
    ), '{}'::jsonb),
    'active_staff_memberships', (SELECT count(*)::integer FROM public.staff_memberships WHERE active),
    'pending_doctor_verifications', (SELECT count(*)::integer FROM public.doctor_verifications WHERE status = 'pending'),
    'approved_doctor_verifications', (SELECT count(*)::integer FROM public.doctor_verifications WHERE status = 'approved')
  ) INTO totals;

  RETURN totals;
END;
$$;

REVOKE ALL ON FUNCTION public.platform_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_stats() TO authenticated;

-- Return timezone and provider labels only for providers tied to rows the
-- current portal user is allowed to read (visits, notes, prescriptions,
-- invoices). This also covers inactive providers
-- that are absent from the public bookable-provider list.
CREATE OR REPLACE FUNCTION public.my_portal_provider_details()
RETURNS TABLE (provider_id uuid, display_name text, practice_name text, timezone text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT p.id, p.display_name, pr.name, pr.timezone
  FROM public.providers AS p
  JOIN public.practices AS pr ON pr.id = p.practice_id
  WHERE EXISTS (
    SELECT 1 FROM public.medical_records AS mr
    WHERE mr.provider_id = p.id AND public.is_portal_patient(mr.patient_id)
  ) OR EXISTS (
    SELECT 1 FROM public.prescriptions AS rx
    WHERE rx.provider_id = p.id AND public.is_portal_patient(rx.patient_id)
  ) OR EXISTS (
    SELECT 1 FROM public.appointments AS a
    WHERE a.provider_id = p.id AND public.is_portal_patient(a.patient_id)
  ) OR EXISTS (
    SELECT 1 FROM public.invoices AS i
    WHERE i.provider_id = p.id AND public.is_portal_patient(i.patient_id)
  )
$$;

REVOKE ALL ON FUNCTION public.my_portal_provider_details() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_portal_provider_details() TO authenticated;
