-- Keep pre-visit summary access unchanged while adding the foreign-key index and
-- evaluating one combined read policy instead of two permissive policies.

CREATE INDEX IF NOT EXISTS idx_pre_visit_summaries_site ON public.pre_visit_summaries (site_id);

DROP POLICY IF EXISTS "Portal patients read their pre-visit summaries" ON public.pre_visit_summaries;
DROP POLICY IF EXISTS "Clinical staff read shared pre-visit summaries" ON public.pre_visit_summaries;
CREATE POLICY "Patients and clinical staff read pre-visit summaries"
ON public.pre_visit_summaries FOR SELECT TO authenticated
USING (
  public.is_portal_patient(patient_id)
  OR (
    status = 'shared'
    AND public.can_access_row(practice_id, site_id, ARRAY['clinician', 'nurse']::public.practice_role[])
  )
);
