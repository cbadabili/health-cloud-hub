-- Patient onboarding: a narrow, authenticated practice directory.
-- Patients can choose a registered practice by name and location before their
-- first booking. Only practices with an active site and a verified, active
-- clinician appear; no patient, staff-contact or clinical data is exposed.

CREATE OR REPLACE FUNCTION public.list_patient_practices()
RETURNS TABLE (
  practice_id UUID,
  practice_name TEXT,
  country public.country_code,
  timezone TEXT,
  locations JSONB
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.id,
    p.name,
    p.country,
    p.timezone,
    (
      SELECT jsonb_agg(
        jsonb_build_object('site_id', s.id, 'site_name', s.name, 'address', s.address)
        ORDER BY s.name, s.id
      )
      FROM public.sites s
      WHERE s.practice_id = p.id AND s.active
    ) AS locations
  FROM public.practices p
  WHERE auth.uid() IS NOT NULL
    AND public.has_role(auth.uid(), 'patient')
    AND EXISTS (
      SELECT 1 FROM public.sites s
      WHERE s.practice_id = p.id AND s.active
    )
    AND EXISTS (
      SELECT 1
      FROM public.providers pr
      JOIN public.staff_memberships m ON m.id = pr.membership_id AND m.active
      WHERE pr.practice_id = p.id
        AND pr.active
        AND public.is_verified_doctor(pr.user_id)
    )
  ORDER BY p.name, p.id;
$$;

REVOKE ALL ON FUNCTION public.list_patient_practices() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_patient_practices() TO authenticated;
