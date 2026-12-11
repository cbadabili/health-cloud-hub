ALTER FUNCTION public.has_role(uuid, public.app_role) SET search_path = '';

DROP POLICY IF EXISTS "Signed-in users read ICD-10 codes" ON public.icd10_codes;
CREATE POLICY "Practice staff and admins read ICD-10 codes"
  ON public.icd10_codes FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.staff_memberships m
      WHERE m.user_id = (select auth.uid()) AND m.active
    )
    OR (select public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  );