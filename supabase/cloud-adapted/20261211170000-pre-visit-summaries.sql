-- Patient-reviewed AI pre-visit summaries.
-- Drafts are private to the portal patient; only explicitly shared summaries are
-- visible to clinicians and nurses with MFA and access to the appointment site.

CREATE TABLE public.pre_visit_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  appointment_id UUID NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE RESTRICT,
  concerns TEXT NOT NULL CHECK (length(btrim(concerns)) BETWEEN 10 AND 4000),
  summary JSONB NOT NULL CHECK (jsonb_typeof(summary) = 'object'),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'shared')),
  created_by UUID NOT NULL,
  shared_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pre_visit_shared_timestamp CHECK ((status = 'shared' AND shared_at IS NOT NULL) OR (status = 'draft' AND shared_at IS NULL))
);

GRANT SELECT ON public.pre_visit_summaries TO authenticated;
GRANT ALL ON public.pre_visit_summaries TO service_role;

ALTER TABLE public.pre_visit_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Portal patients read their pre-visit summaries"
ON public.pre_visit_summaries FOR SELECT TO authenticated
USING (public.is_portal_patient(patient_id));

CREATE POLICY "Clinical staff read shared pre-visit summaries"
ON public.pre_visit_summaries FOR SELECT TO authenticated
USING (
  status = 'shared'
  AND public.can_access_row(practice_id, site_id, ARRAY['clinician', 'nurse']::public.practice_role[])
);

CREATE INDEX idx_pre_visit_summaries_patient ON public.pre_visit_summaries (patient_id, updated_at DESC);
CREATE INDEX idx_pre_visit_summaries_practice ON public.pre_visit_summaries (practice_id);

CREATE TRIGGER enforce_same_practice BEFORE INSERT OR UPDATE ON public.pre_visit_summaries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice();
CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.pre_visit_summaries
  FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.pre_visit_summaries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- The only patient write path. It re-checks portal ownership, the active visit,
-- the expected structured fields and all tenancy references on every save.
CREATE OR REPLACE FUNCTION public.save_pre_visit_summary(
  _appointment_id UUID,
  _concerns TEXT,
  _summary JSONB,
  _share BOOLEAN DEFAULT false
)
RETURNS public.pre_visit_summaries
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  appt public.appointments%ROWTYPE;
  saved public.pre_visit_summaries%ROWTYPE;
  required_keys TEXT[] := ARRAY[
    'chief_concern', 'symptoms', 'duration', 'severity', 'relevant_history',
    'current_medications', 'allergies', 'questions', 'additional_notes'
  ];
  text_keys TEXT[] := ARRAY[
    'chief_concern', 'duration', 'severity', 'relevant_history',
    'current_medications', 'allergies', 'additional_notes'
  ];
  array_keys TEXT[] := ARRAY['symptoms', 'questions'];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF _concerns IS NULL OR length(btrim(_concerns)) NOT BETWEEN 10 AND 4000 THEN
    RAISE EXCEPTION 'INVALID_CONCERNS';
  END IF;
  IF _summary IS NULL OR jsonb_typeof(_summary) <> 'object'
     OR NOT (_summary ?& required_keys)
     OR EXISTS (
       SELECT 1 FROM jsonb_each(_summary) field
       WHERE field.key = ANY(text_keys) AND jsonb_typeof(field.value) <> 'string'
     )
     OR EXISTS (
       SELECT 1 FROM jsonb_each(_summary) field
       WHERE field.key = ANY(array_keys) AND jsonb_typeof(field.value) <> 'array'
     )
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(_summary->'symptoms') item
       WHERE jsonb_typeof(item) <> 'string'
     )
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(_summary->'questions') item
       WHERE jsonb_typeof(item) <> 'string'
     )
     OR length(_summary::text) > 16000 THEN
    RAISE EXCEPTION 'INVALID_SUMMARY';
  END IF;

  SELECT * INTO appt FROM public.appointments
  WHERE id = _appointment_id AND status IN ('booked', 'checked_in', 'in_room');
  IF appt.id IS NULL OR NOT public.is_portal_patient(appt.patient_id) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;

  INSERT INTO public.pre_visit_summaries (
    practice_id, site_id, patient_id, appointment_id, concerns, summary,
    status, created_by, shared_at
  ) VALUES (
    appt.practice_id, appt.site_id, appt.patient_id, appt.id,
    btrim(_concerns), _summary,
    CASE WHEN _share THEN 'shared' ELSE 'draft' END,
    auth.uid(), CASE WHEN _share THEN now() ELSE NULL END
  )
  ON CONFLICT (appointment_id) DO UPDATE SET
    concerns = EXCLUDED.concerns,
    summary = EXCLUDED.summary,
    status = CASE
      WHEN _share OR public.pre_visit_summaries.status = 'shared' THEN 'shared'
      ELSE 'draft'
    END,
    shared_at = CASE
      WHEN _share OR public.pre_visit_summaries.status = 'shared'
        THEN coalesce(public.pre_visit_summaries.shared_at, now())
      ELSE NULL
    END
  RETURNING * INTO saved;

  RETURN saved;
END $$;

REVOKE ALL ON FUNCTION public.save_pre_visit_summary(UUID, TEXT, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_pre_visit_summary(UUID, TEXT, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_pre_visit_summary(UUID, TEXT, JSONB, BOOLEAN) TO service_role;
