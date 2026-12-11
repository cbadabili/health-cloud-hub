-- Increment 3: clinical encounters.
--
-- A consultation is an encounter: vitals, allergies (patient-level), ICD-10
-- diagnoses, a clinical note that is signed and then locked (changes are
-- dated, signed amendments), prescriptions and documents.
--
-- Founder decisions (2026-12-10), enforced here, not only in the app:
--   * Nurses record vitals and allergies. Diagnoses, notes, prescriptions and
--     signing are for verified clinicians only.
--   * Signed encounters are locked: nothing in them can be updated or deleted
--     by anyone. Changes are amendments, signed when written, and the original
--     stays.
--   * Diagnoses come from an ICD-10 lookup table. The full code list is loaded
--     by scripts/import-icd10.sh from a file the founder supplies; it is never
--     committed (licence to be confirmed; public repository).
--   * Documents: private bucket, PDF/JPG/PNG up to 10 MB, folder per practice
--     and patient, opened through short-lived signed links, every open audited.
--   * The patient portal sees signed encounters only, with their diagnoses and
--     treatment plan; never notes, never open encounters.
--
-- Existing medical_records rows are kept as "earlier records" and not touched.

-- 1. Tables ------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.encounters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  appointment_id UUID UNIQUE REFERENCES public.appointments(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'signed')),
  reason TEXT CHECK (reason IS NULL OR length(reason) <= 1000),
  treatment_plan TEXT CHECK (treatment_plan IS NULL OR length(treatment_plan) <= 5000),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  signed_at TIMESTAMPTZ,
  signed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT encounters_signed_consistent CHECK ((status = 'signed') = (signed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_encounters_patient ON public.encounters (patient_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_encounters_practice_open ON public.encounters (practice_id, status, opened_at DESC);

CREATE TABLE IF NOT EXISTS public.encounter_vitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  encounter_id UUID NOT NULL REFERENCES public.encounters(id) ON DELETE RESTRICT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  systolic INTEGER CHECK (systolic BETWEEN 40 AND 300),
  diastolic INTEGER CHECK (diastolic BETWEEN 20 AND 200),
  pulse INTEGER CHECK (pulse BETWEEN 20 AND 250),
  temperature_c NUMERIC(4,1) CHECK (temperature_c BETWEEN 30 AND 45),
  respiratory_rate INTEGER CHECK (respiratory_rate BETWEEN 4 AND 80),
  spo2 INTEGER CHECK (spo2 BETWEEN 50 AND 100),
  weight_kg NUMERIC(5,1) CHECK (weight_kg BETWEEN 0.3 AND 400),
  height_cm NUMERIC(5,1) CHECK (height_cm BETWEEN 20 AND 250),
  glucose_mmol NUMERIC(4,1) CHECK (glucose_mmol BETWEEN 0.5 AND 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT encounter_vitals_something CHECK (num_nonnulls(systolic, diastolic, pulse, temperature_c, respiratory_rate,
    spo2, weight_kg, height_cm, glucose_mmol) > 0),
  CONSTRAINT encounter_vitals_bp_pair CHECK ((systolic IS NULL) = (diastolic IS NULL)),
  CONSTRAINT encounter_vitals_bp_order CHECK (systolic IS NULL OR systolic > diastolic)
);
CREATE INDEX IF NOT EXISTS idx_encounter_vitals_encounter ON public.encounter_vitals (encounter_id, recorded_at);

CREATE TABLE IF NOT EXISTS public.patient_allergies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  substance TEXT NOT NULL CHECK (length(btrim(substance)) BETWEEN 1 AND 200),
  reaction TEXT CHECK (reaction IS NULL OR length(reaction) <= 500),
  severity TEXT NOT NULL DEFAULT 'moderate' CHECK (severity IN ('mild', 'moderate', 'severe')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_patient_allergies_patient ON public.patient_allergies (patient_id, status);

-- Reference data, not practice data: shared by every practice.
CREATE TABLE IF NOT EXISTS public.icd10_codes (
  code TEXT PRIMARY KEY CHECK (code ~ '^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$'),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 500),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_icd10_description ON public.icd10_codes (lower(description));

CREATE TABLE IF NOT EXISTS public.encounter_diagnoses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  encounter_id UUID NOT NULL REFERENCES public.encounters(id) ON DELETE RESTRICT,
  code TEXT NOT NULL REFERENCES public.icd10_codes(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  note TEXT CHECK (note IS NULL OR length(note) <= 500),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (encounter_id, code)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_encounter_primary_diagnosis ON public.encounter_diagnoses (encounter_id) WHERE is_primary;

CREATE TABLE IF NOT EXISTS public.encounter_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  encounter_id UUID NOT NULL REFERENCES public.encounters(id) ON DELETE RESTRICT,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'amendment')),
  body TEXT NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 20000),
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT encounter_notes_amendment_signed CHECK (kind = 'note' OR signed_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_encounter_notes_encounter ON public.encounter_notes (encounter_id, created_at);

ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS encounter_id UUID REFERENCES public.encounters(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_prescriptions_encounter ON public.prescriptions (encounter_id);

CREATE TABLE IF NOT EXISTS public.patient_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  encounter_id UUID REFERENCES public.encounters(id) ON DELETE RESTRICT,
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL CHECK (length(btrim(file_name)) BETWEEN 1 AND 255),
  content_type TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  title TEXT CHECK (title IS NULL OR length(title) <= 200),
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Files live under <practice_id>/<patient_id at upload>/ in the clinical-documents bucket
  -- (a later merge moves the row, not the file).
  CONSTRAINT patient_documents_path CHECK (storage_path LIKE practice_id::text || '/%')
);
CREATE INDEX IF NOT EXISTS idx_patient_documents_patient ON public.patient_documents (patient_id, created_at DESC);

-- 2. Same-practice integrity now also covers encounter references ---------------

CREATE OR REPLACE FUNCTION public.enforce_same_practice()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  row_json JSONB := to_jsonb(NEW);
  ref_practice UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.practice_id IS DISTINCT FROM OLD.practice_id THEN
    RAISE EXCEPTION 'PRACTICE_IS_IMMUTABLE';
  END IF;
  IF row_json ? 'patient_id' AND row_json->>'patient_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.patients WHERE id = (row_json->>'patient_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: patient'; END IF;
  END IF;
  IF row_json ? 'provider_id' AND row_json->>'provider_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.providers WHERE id = (row_json->>'provider_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: provider'; END IF;
  END IF;
  IF row_json ? 'site_id' AND row_json->>'site_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.sites WHERE id = (row_json->>'site_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: site'; END IF;
  END IF;
  IF row_json ? 'room_id' AND row_json->>'room_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.rooms WHERE id = (row_json->>'room_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: room'; END IF;
  END IF;
  IF row_json ? 'membership_id' AND row_json->>'membership_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.staff_memberships WHERE id = (row_json->>'membership_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: membership'; END IF;
  END IF;
  IF row_json ? 'appointment_id' AND row_json->>'appointment_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.appointments WHERE id = (row_json->>'appointment_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: appointment'; END IF;
  END IF;
  IF row_json ? 'medical_record_id' AND row_json->>'medical_record_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.medical_records WHERE id = (row_json->>'medical_record_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: medical record'; END IF;
  END IF;
  IF row_json ? 'encounter_id' AND row_json->>'encounter_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.encounters WHERE id = (row_json->>'encounter_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: encounter'; END IF;
  END IF;
  IF row_json ? 'merged_into' AND row_json->>'merged_into' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.patients WHERE id = (row_json->>'merged_into')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: merged_into'; END IF;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['encounters', 'encounter_vitals', 'patient_allergies', 'encounter_diagnoses',
                           'encounter_notes', 'patient_documents'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS enforce_same_practice ON public.%I', t);
    EXECUTE format('CREATE TRIGGER enforce_same_practice BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS audit_row_change ON public.%I', t);
    EXECUTE format('CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_row_change()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', t);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
  END LOOP;
END $$;

-- 3. Helpers --------------------------------------------------------------------------

-- Clinical readers: clinicians and nurses with site access to the encounter.
CREATE OR REPLACE FUNCTION public.can_read_encounter(_encounter_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.encounters e
    WHERE e.id = _encounter_id
      AND public.can_access_row(e.practice_id, e.site_id, ARRAY['clinician', 'nurse']::public.practice_role[])
  )
$$;

-- Nurses and clinicians may record vitals on an open encounter at a site they work at.
CREATE OR REPLACE FUNCTION public.can_record_vitals(_encounter_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.encounters e
    WHERE e.id = _encounter_id AND e.status = 'open'
      AND public.can_access_row(e.practice_id, e.site_id, ARRAY['clinician', 'nurse']::public.practice_role[])
  )
$$;

-- The encounter's own clinician (verified, active, MFA, site access), while it is open.
CREATE OR REPLACE FUNCTION public.is_encounter_clinician(_encounter_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.encounters e
    WHERE e.id = _encounter_id AND e.status = 'open'
      AND public.is_practice_clinician(e.practice_id)
      AND e.provider_id = public.my_provider_id(e.practice_id)
      AND public.can_access_row(e.practice_id, e.site_id, ARRAY['clinician']::public.practice_role[])
  )
$$;

-- Portal patients see their own signed encounters only.
CREATE OR REPLACE FUNCTION public.is_portal_signed_encounter(_encounter_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.encounters e
    WHERE e.id = _encounter_id AND e.status = 'signed' AND public.is_portal_patient(e.patient_id)
  )
$$;

CREATE OR REPLACE FUNCTION public.try_uuid(_value TEXT)
RETURNS UUID LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
BEGIN
  RETURN _value::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END $$;

-- 4. Lock everything about a signed encounter -------------------------------------

CREATE OR REPLACE FUNCTION public.encounter_is_signed(_encounter_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT status = 'signed' FROM public.encounters WHERE id = _encounter_id), false)
$$;

-- merge_patients may move a signed record to the surviving patient; nothing else changes.
CREATE OR REPLACE FUNCTION public.is_merge_move(_old JSONB, _new JSONB)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(current_setting('clinithetics.merging', true), '') = 'on'
     AND (_old - ARRAY['patient_id', 'updated_at']) = (_new - ARRAY['patient_id', 'updated_at'])
$$;

CREATE OR REPLACE FUNCTION public.lock_signed_encounter()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND public.is_merge_move(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  -- Encounters are clinical records: never deleted, and frozen once signed.
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'DELETE_NOT_ALLOWED'; END IF;
  IF OLD.status = 'signed' THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
  -- Status may only become signed through sign_encounter (which sets this flag).
  IF NEW.status = 'signed' AND coalesce(current_setting('clinithetics.signing', true), '') <> 'on' THEN
    RAISE EXCEPTION 'USE_SIGN_ENCOUNTER';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lock_signed_encounter ON public.encounters;
CREATE TRIGGER lock_signed_encounter BEFORE UPDATE OR DELETE ON public.encounters
  FOR EACH ROW EXECUTE FUNCTION public.lock_signed_encounter();

-- Vitals and diagnoses: no change of any kind once the encounter is signed.
CREATE OR REPLACE FUNCTION public.lock_signed_encounter_children()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE enc UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.encounter_id ELSE NEW.encounter_id END;
BEGIN
  IF public.encounter_is_signed(enc) OR (TG_OP = 'UPDATE' AND public.encounter_is_signed(OLD.encounter_id)) THEN
    RAISE EXCEPTION 'ENCOUNTER_SIGNED';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS lock_signed_encounter ON public.encounter_vitals;
CREATE TRIGGER lock_signed_encounter BEFORE INSERT OR UPDATE OR DELETE ON public.encounter_vitals
  FOR EACH ROW EXECUTE FUNCTION public.lock_signed_encounter_children();
DROP TRIGGER IF EXISTS lock_signed_encounter ON public.encounter_diagnoses;
CREATE TRIGGER lock_signed_encounter BEFORE INSERT OR UPDATE OR DELETE ON public.encounter_diagnoses
  FOR EACH ROW EXECUTE FUNCTION public.lock_signed_encounter_children();

-- Notes: a signed note never changes or disappears. After signing, only
-- amendments (already signed) may be added, and only by amend_encounter.
CREATE OR REPLACE FUNCTION public.lock_signed_notes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.signed_at IS NOT NULL OR public.encounter_is_signed(OLD.encounter_id) THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.signed_at IS NOT NULL THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
    IF NEW.kind <> OLD.kind OR NEW.author_id <> OLD.author_id OR NEW.encounter_id <> OLD.encounter_id THEN
      RAISE EXCEPTION 'NOT_ALLOWED';
    END IF;
    IF NEW.signed_at IS NOT NULL AND coalesce(current_setting('clinithetics.signing', true), '') <> 'on' THEN
      RAISE EXCEPTION 'USE_SIGN_ENCOUNTER';
    END IF;
    RETURN NEW;
  END IF;
  -- INSERT
  IF NEW.kind = 'amendment' THEN
    IF coalesce(current_setting('clinithetics.amending', true), '') <> 'on' THEN RAISE EXCEPTION 'USE_AMEND_ENCOUNTER'; END IF;
  ELSIF public.encounter_is_signed(NEW.encounter_id) THEN
    RAISE EXCEPTION 'ENCOUNTER_SIGNED';
  ELSIF NEW.signed_at IS NOT NULL THEN
    RAISE EXCEPTION 'USE_SIGN_ENCOUNTER';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lock_signed_notes ON public.encounter_notes;
CREATE TRIGGER lock_signed_notes BEFORE INSERT OR UPDATE OR DELETE ON public.encounter_notes
  FOR EACH ROW EXECUTE FUNCTION public.lock_signed_notes();

-- Prescriptions from a signed encounter: the only change allowed is cancelling.
CREATE OR REPLACE FUNCTION public.lock_signed_prescriptions()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.encounter_id IS NOT NULL AND public.encounter_is_signed(OLD.encounter_id) THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.encounter_id IS NOT NULL AND public.encounter_is_signed(NEW.encounter_id) THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
    RETURN NEW;
  END IF;
  IF OLD.encounter_id IS NOT NULL AND public.encounter_is_signed(OLD.encounter_id) THEN
    IF public.is_merge_move(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
    IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled'
       AND (to_jsonb(NEW) - ARRAY['status', 'updated_at']) = (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'ENCOUNTER_SIGNED';
  END IF;
  IF NEW.encounter_id IS DISTINCT FROM OLD.encounter_id AND NEW.encounter_id IS NOT NULL
     AND public.encounter_is_signed(NEW.encounter_id) THEN
    RAISE EXCEPTION 'ENCOUNTER_SIGNED';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lock_signed_prescriptions ON public.prescriptions;
CREATE TRIGGER lock_signed_prescriptions BEFORE INSERT OR UPDATE OR DELETE ON public.prescriptions
  FOR EACH ROW EXECUTE FUNCTION public.lock_signed_prescriptions();

-- Allergy history is never deleted (set it inactive instead); documents stay too.
CREATE OR REPLACE FUNCTION public.refuse_delete()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'DELETE_NOT_ALLOWED';
END $$;
DROP TRIGGER IF EXISTS refuse_delete ON public.patient_allergies;
CREATE TRIGGER refuse_delete BEFORE DELETE ON public.patient_allergies FOR EACH ROW EXECUTE FUNCTION public.refuse_delete();
DROP TRIGGER IF EXISTS refuse_delete ON public.patient_documents;
CREATE TRIGGER refuse_delete BEFORE DELETE ON public.patient_documents FOR EACH ROW EXECUTE FUNCTION public.refuse_delete();

-- 5. Row-level security ------------------------------------------------------------

ALTER TABLE public.encounters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encounter_vitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_allergies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icd10_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encounter_diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encounter_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.encounters, public.encounter_vitals, public.patient_allergies, public.icd10_codes,
  public.encounter_diagnoses, public.encounter_notes, public.patient_documents FROM PUBLIC, anon;
REVOKE ALL ON public.encounters, public.encounter_vitals, public.patient_allergies, public.icd10_codes,
  public.encounter_diagnoses, public.encounter_notes, public.patient_documents FROM authenticated;

-- Encounters: opened and signed through functions; the clinician edits two fields.
GRANT SELECT ON public.encounters TO authenticated;
GRANT UPDATE (reason, treatment_plan) ON public.encounters TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read encounters" ON public.encounters;
CREATE POLICY "Clinical staff read encounters" ON public.encounters FOR SELECT
  USING (public.can_access_row(practice_id, site_id, ARRAY['clinician', 'nurse']::public.practice_role[]));
DROP POLICY IF EXISTS "Portal users read their signed encounters" ON public.encounters;
CREATE POLICY "Portal users read their signed encounters" ON public.encounters FOR SELECT
  USING (status = 'signed' AND public.is_portal_patient(patient_id));
DROP POLICY IF EXISTS "The encounter's clinician updates it while open" ON public.encounters;
CREATE POLICY "The encounter's clinician updates it while open" ON public.encounters FOR UPDATE
  USING (public.is_encounter_clinician(id)) WITH CHECK (public.is_encounter_clinician(id));

-- Vitals: nurses and clinicians.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.encounter_vitals TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read vitals" ON public.encounter_vitals;
CREATE POLICY "Clinical staff read vitals" ON public.encounter_vitals FOR SELECT
  USING (public.can_read_encounter(encounter_id));
DROP POLICY IF EXISTS "Nurses and clinicians record vitals" ON public.encounter_vitals;
CREATE POLICY "Nurses and clinicians record vitals" ON public.encounter_vitals FOR INSERT
  WITH CHECK (public.can_record_vitals(encounter_id) AND recorded_by = auth.uid());
DROP POLICY IF EXISTS "Nurses and clinicians correct vitals while open" ON public.encounter_vitals;
CREATE POLICY "Nurses and clinicians correct vitals while open" ON public.encounter_vitals FOR UPDATE
  USING (public.can_record_vitals(encounter_id)) WITH CHECK (public.can_record_vitals(encounter_id));
DROP POLICY IF EXISTS "Nurses and clinicians remove vitals while open" ON public.encounter_vitals;
CREATE POLICY "Nurses and clinicians remove vitals while open" ON public.encounter_vitals FOR DELETE
  USING (public.can_record_vitals(encounter_id));

-- Allergies: patient-level; nurses and clinicians record and update, nobody deletes.
GRANT SELECT, INSERT, UPDATE ON public.patient_allergies TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read allergies" ON public.patient_allergies;
CREATE POLICY "Clinical staff read allergies" ON public.patient_allergies FOR SELECT
  USING (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]));
DROP POLICY IF EXISTS "Nurses and clinicians record allergies" ON public.patient_allergies;
CREATE POLICY "Nurses and clinicians record allergies" ON public.patient_allergies FOR INSERT
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]) AND recorded_by = auth.uid());
DROP POLICY IF EXISTS "Nurses and clinicians update allergies" ON public.patient_allergies;
CREATE POLICY "Nurses and clinicians update allergies" ON public.patient_allergies FOR UPDATE
  USING (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]))
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]));

-- ICD-10: everyone signed in may look codes up; only the importer (database owner) writes.
GRANT SELECT ON public.icd10_codes TO authenticated;
DROP POLICY IF EXISTS "Signed-in users read ICD-10 codes" ON public.icd10_codes;
CREATE POLICY "Signed-in users read ICD-10 codes" ON public.icd10_codes FOR SELECT USING (auth.uid() IS NOT NULL);

-- Diagnoses: the encounter's clinician writes; clinical staff read; the portal sees signed ones.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.encounter_diagnoses TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read diagnoses" ON public.encounter_diagnoses;
CREATE POLICY "Clinical staff read diagnoses" ON public.encounter_diagnoses FOR SELECT
  USING (public.can_read_encounter(encounter_id));
DROP POLICY IF EXISTS "Portal users read diagnoses of their signed encounters" ON public.encounter_diagnoses;
CREATE POLICY "Portal users read diagnoses of their signed encounters" ON public.encounter_diagnoses FOR SELECT
  USING (public.is_portal_signed_encounter(encounter_id));
DROP POLICY IF EXISTS "The encounter's clinician adds diagnoses" ON public.encounter_diagnoses;
CREATE POLICY "The encounter's clinician adds diagnoses" ON public.encounter_diagnoses FOR INSERT
  WITH CHECK (public.is_encounter_clinician(encounter_id) AND created_by = auth.uid());
DROP POLICY IF EXISTS "The encounter's clinician edits diagnoses" ON public.encounter_diagnoses;
CREATE POLICY "The encounter's clinician edits diagnoses" ON public.encounter_diagnoses FOR UPDATE
  USING (public.is_encounter_clinician(encounter_id)) WITH CHECK (public.is_encounter_clinician(encounter_id));
DROP POLICY IF EXISTS "The encounter's clinician removes diagnoses" ON public.encounter_diagnoses;
CREATE POLICY "The encounter's clinician removes diagnoses" ON public.encounter_diagnoses FOR DELETE
  USING (public.is_encounter_clinician(encounter_id));

-- Notes: the encounter's clinician drafts; clinical staff read; never the portal.
GRANT SELECT, INSERT, UPDATE ON public.encounter_notes TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read notes" ON public.encounter_notes;
CREATE POLICY "Clinical staff read notes" ON public.encounter_notes FOR SELECT
  USING (public.can_read_encounter(encounter_id));
DROP POLICY IF EXISTS "The encounter's clinician drafts notes" ON public.encounter_notes;
CREATE POLICY "The encounter's clinician drafts notes" ON public.encounter_notes FOR INSERT
  WITH CHECK (kind = 'note' AND author_id = auth.uid() AND public.is_encounter_clinician(encounter_id));
DROP POLICY IF EXISTS "Authors edit their unsigned notes" ON public.encounter_notes;
CREATE POLICY "Authors edit their unsigned notes" ON public.encounter_notes FOR UPDATE
  USING (author_id = auth.uid() AND signed_at IS NULL AND public.is_encounter_clinician(encounter_id))
  WITH CHECK (author_id = auth.uid() AND public.is_encounter_clinician(encounter_id));

-- Documents: clinicians and nurses of the practice; the file must sit in that practice's folder.
GRANT SELECT, INSERT, UPDATE ON public.patient_documents TO authenticated;
DROP POLICY IF EXISTS "Clinical staff read documents" ON public.patient_documents;
CREATE POLICY "Clinical staff read documents" ON public.patient_documents FOR SELECT
  USING (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]));
DROP POLICY IF EXISTS "Clinical staff add documents" ON public.patient_documents;
CREATE POLICY "Clinical staff add documents" ON public.patient_documents FOR INSERT
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[])
              AND uploaded_by = auth.uid()
              AND (encounter_id IS NULL OR NOT public.encounter_is_signed(encounter_id)));
DROP POLICY IF EXISTS "Clinical staff retitle documents" ON public.patient_documents;
CREATE POLICY "Clinical staff retitle documents" ON public.patient_documents FOR UPDATE
  USING (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]))
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]));
REVOKE UPDATE ON public.patient_documents FROM authenticated;
GRANT UPDATE (title) ON public.patient_documents TO authenticated;

-- Prescriptions: the portal no longer sees prescriptions of an open encounter.
DROP POLICY IF EXISTS "Portal users read their own prescriptions" ON public.prescriptions;
CREATE POLICY "Portal users read their own prescriptions" ON public.prescriptions FOR SELECT
  USING (public.is_portal_patient(patient_id) AND (encounter_id IS NULL OR public.encounter_is_signed(encounter_id)));

-- 6. Storage: private bucket for clinical documents ---------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('clinical-documents', 'clinical-documents', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Folder layout: <practice_id>/<patient_id>/<file>. The patient must belong to that practice.
CREATE OR REPLACE FUNCTION public.can_use_clinical_folder(_name TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients p
    WHERE p.id = public.try_uuid((storage.foldername(_name))[2])
      AND p.practice_id = public.try_uuid((storage.foldername(_name))[1])
      AND public.has_practice_role(p.practice_id, ARRAY['clinician', 'nurse']::public.practice_role[])
  )
$$;

DROP POLICY IF EXISTS "Clinical staff upload clinical documents" ON storage.objects;
CREATE POLICY "Clinical staff upload clinical documents" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'clinical-documents' AND public.can_use_clinical_folder(name));
DROP POLICY IF EXISTS "Clinical staff read clinical documents" ON storage.objects;
CREATE POLICY "Clinical staff read clinical documents" ON storage.objects FOR SELECT
  USING (bucket_id = 'clinical-documents' AND public.can_use_clinical_folder(name));

-- 7. Functions -----------------------------------------------------------------------

-- Start a consultation for an arrived visit (the visit's own clinician).
CREATE OR REPLACE FUNCTION public.start_encounter(_appointment_id UUID)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE appt public.appointments; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO appt FROM public.appointments WHERE id = _appointment_id;
  IF appt.id IS NULL
     OR NOT public.is_practice_clinician(appt.practice_id)
     OR appt.provider_id IS DISTINCT FROM public.my_provider_id(appt.practice_id)
     OR NOT public.can_access_row(appt.practice_id, appt.site_id, ARRAY['clinician']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  -- Arrived visits only; a completed visit may still be written up afterwards.
  IF appt.status NOT IN ('checked_in', 'in_room', 'completed') THEN RAISE EXCEPTION 'VISIT_NOT_IN_ROOM'; END IF;
  IF EXISTS (SELECT 1 FROM public.encounters WHERE appointment_id = _appointment_id) THEN
    RAISE EXCEPTION 'ENCOUNTER_EXISTS';
  END IF;
  -- Calling a checked-in patient in moves the visit to "in room".
  IF appt.status = 'checked_in' THEN
    UPDATE public.appointments SET status = 'in_room', in_room_at = now() WHERE id = appt.id;
  END IF;
  INSERT INTO public.encounters (practice_id, site_id, patient_id, provider_id, appointment_id, reason, opened_by)
  VALUES (appt.practice_id, appt.site_id, appt.patient_id, appt.provider_id, appt.id, appt.reason_for_visit, auth.uid())
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- Start a consultation without a booked visit.
CREATE OR REPLACE FUNCTION public.start_walk_in_encounter(_patient_id UUID, _site_id UUID, _reason TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE pat public.patients; prov UUID; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO pat FROM public.patients WHERE id = _patient_id AND status = 'active';
  IF pat.id IS NULL OR NOT public.is_practice_clinician(pat.practice_id)
     OR NOT public.can_access_row(pat.practice_id, _site_id, ARRAY['clinician']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  prov := public.my_provider_id(pat.practice_id);
  IF prov IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  INSERT INTO public.encounters (practice_id, site_id, patient_id, provider_id, reason, opened_by)
  VALUES (pat.practice_id, _site_id, pat.id, prov, nullif(btrim(coalesce(_reason, '')), ''), auth.uid())
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- Sign: the encounter's own clinician, with at least one note. Locks the encounter.
CREATE OR REPLACE FUNCTION public.sign_encounter(_encounter_id UUID)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE enc public.encounters;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO enc FROM public.encounters WHERE id = _encounter_id FOR UPDATE;
  IF enc.id IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF enc.status = 'signed' THEN RAISE EXCEPTION 'ENCOUNTER_SIGNED'; END IF;
  IF NOT public.is_encounter_clinician(_encounter_id) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.encounter_notes WHERE encounter_id = _encounter_id AND kind = 'note') THEN
    RAISE EXCEPTION 'NOTE_REQUIRED';
  END IF;
  PERFORM set_config('clinithetics.signing', 'on', true);
  UPDATE public.encounter_notes SET signed_at = now() WHERE encounter_id = _encounter_id AND signed_at IS NULL;
  UPDATE public.encounters SET status = 'signed', signed_at = now(), signed_by = auth.uid() WHERE id = _encounter_id;
  PERFORM set_config('clinithetics.signing', 'off', true);
  PERFORM public.write_audit_event(enc.practice_id, 'encounters.signed', 'encounters', _encounter_id);
END $$;

-- Amend a signed encounter: any verified clinician of the practice with site access.
CREATE OR REPLACE FUNCTION public.amend_encounter(_encounter_id UUID, _body TEXT)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE enc public.encounters; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO enc FROM public.encounters WHERE id = _encounter_id;
  IF enc.id IS NULL OR NOT public.is_practice_clinician(enc.practice_id)
     OR NOT public.can_access_row(enc.practice_id, enc.site_id, ARRAY['clinician']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF enc.status <> 'signed' THEN RAISE EXCEPTION 'ENCOUNTER_NOT_SIGNED'; END IF;
  IF length(btrim(coalesce(_body, ''))) < 3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  PERFORM set_config('clinithetics.amending', 'on', true);
  INSERT INTO public.encounter_notes (practice_id, encounter_id, author_id, kind, body, signed_at)
  VALUES (enc.practice_id, enc.id, auth.uid(), 'amendment', btrim(_body), now())
  RETURNING id INTO new_id;
  PERFORM set_config('clinithetics.amending', 'off', true);
  PERFORM public.write_audit_event(enc.practice_id, 'encounters.amended', 'encounters', _encounter_id,
    jsonb_build_object('note_id', new_id));
  RETURN new_id;
END $$;

-- Look up ICD-10 codes by code prefix or words in the description.
CREATE OR REPLACE FUNCTION public.search_icd10(_query TEXT, _limit INTEGER DEFAULT 20)
RETURNS TABLE (code TEXT, description TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH q AS (SELECT btrim(coalesce(_query, '')) AS text)
  SELECT c.code, c.description FROM public.icd10_codes c, q
  WHERE auth.uid() IS NOT NULL AND length(q.text) >= 2 AND (
    upper(c.code) LIKE upper(replace(replace(q.text, '%', ''), '_', '')) || '%'
    OR NOT EXISTS (
      SELECT 1 FROM regexp_split_to_table(lower(q.text), '\s+') w
      WHERE w <> '' AND position(w IN lower(c.description)) = 0
    )
  )
  ORDER BY (upper(c.code) LIKE upper(q.text) || '%') DESC, c.code
  LIMIT least(greatest(coalesce(_limit, 20), 1), 50)
$$;

-- Opening a document is audited (reads can't fire triggers).
CREATE OR REPLACE FUNCTION public.log_document_view(_document_id UUID)
RETURNS TEXT LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE doc public.patient_documents;
BEGIN
  SELECT * INTO doc FROM public.patient_documents WHERE id = _document_id;
  IF doc.id IS NULL OR NOT public.has_practice_role(doc.practice_id, ARRAY['clinician', 'nurse']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  PERFORM public.write_audit_event(doc.practice_id, 'patient_documents.view', 'patient_documents', doc.id,
    jsonb_build_object('patient_id', doc.patient_id));
  RETURN doc.storage_path;
END $$;

-- Everything a printed prescription or referral letter needs, for clinical staff.
CREATE OR REPLACE FUNCTION public.encounter_print_details(_encounter_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE result JSONB;
BEGIN
  IF NOT public.can_read_encounter(_encounter_id) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  SELECT jsonb_build_object(
    'practice_name', pr.name,
    'practice_legal_name', pr.legal_name,
    'practice_registration_no', pr.registration_no,
    'country', pr.country,
    'timezone', pr.timezone,
    'site_name', s.name,
    'site_address', s.address,
    'site_phone', s.phone_e164,
    'provider_name', pv.display_name,
    'provider_council', dv.council,
    'provider_registration_number', dv.registration_number,
    'patient_name', p.first_name || ' ' || p.last_name,
    'patient_date_of_birth', p.date_of_birth,
    'patient_sex', p.sex,
    'patient_id_type', p.id_type,
    'patient_id_number', p.id_number,
    'opened_at', e.opened_at,
    'signed_at', e.signed_at,
    'status', e.status
  ) INTO result
  FROM public.encounters e
  JOIN public.practices pr ON pr.id = e.practice_id
  JOIN public.sites s ON s.id = e.site_id
  JOIN public.providers pv ON pv.id = e.provider_id
  JOIN public.patients p ON p.id = e.patient_id
  LEFT JOIN public.doctor_verifications dv ON dv.doctor_id = pv.user_id
  WHERE e.id = _encounter_id;
  RETURN result;
END $$;

-- The portal's view of past visits: signed encounters only, never notes or vitals.
CREATE OR REPLACE FUNCTION public.my_signed_encounters()
RETURNS TABLE (id UUID, opened_at TIMESTAMPTZ, signed_at TIMESTAMPTZ, practice_name TEXT, timezone TEXT, provider_name TEXT,
               reason TEXT, treatment_plan TEXT, diagnoses JSONB, prescriptions JSONB)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.id, e.opened_at, e.signed_at, pr.name, pr.timezone, pv.display_name, e.reason, e.treatment_plan,
    coalesce((SELECT jsonb_agg(jsonb_build_object('code', d.code, 'description', c.description, 'is_primary', d.is_primary)
                               ORDER BY d.is_primary DESC, d.code)
              FROM public.encounter_diagnoses d JOIN public.icd10_codes c ON c.code = d.code
              WHERE d.encounter_id = e.id), '[]'::jsonb),
    coalesce((SELECT jsonb_agg(jsonb_build_object('medication_name', rx.medication_name, 'dosage', rx.dosage,
                                                  'frequency', rx.frequency, 'duration', rx.duration,
                                                  'instructions', rx.instructions, 'status', rx.status)
                               ORDER BY rx.created_at)
              FROM public.prescriptions rx WHERE rx.encounter_id = e.id), '[]'::jsonb)
  FROM public.encounters e
  JOIN public.practices pr ON pr.id = e.practice_id
  JOIN public.providers pv ON pv.id = e.provider_id
  WHERE e.status = 'signed' AND auth.uid() IS NOT NULL AND public.is_portal_patient(e.patient_id)
  ORDER BY e.opened_at DESC
$$;

-- Staff list of encounters with names, newest first (open ones on top).
CREATE OR REPLACE FUNCTION public.practice_encounters(_practice_id UUID, _patient_id UUID DEFAULT NULL,
                                                      _open_only BOOLEAN DEFAULT false, _limit INTEGER DEFAULT 50)
RETURNS TABLE (id UUID, patient_id UUID, patient_name TEXT, provider_id UUID, provider_name TEXT, site_id UUID,
               site_name TEXT, appointment_id UUID, status TEXT, reason TEXT, opened_at TIMESTAMPTZ, signed_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.id, e.patient_id, p.first_name || ' ' || p.last_name, e.provider_id, pv.display_name, e.site_id, s.name,
         e.appointment_id, e.status, e.reason, e.opened_at, e.signed_at
  FROM public.encounters e
  JOIN public.patients p ON p.id = e.patient_id
  JOIN public.providers pv ON pv.id = e.provider_id
  JOIN public.sites s ON s.id = e.site_id
  WHERE e.practice_id = _practice_id
    AND public.can_access_row(e.practice_id, e.site_id, ARRAY['clinician', 'nurse']::public.practice_role[])
    AND (_patient_id IS NULL OR e.patient_id = _patient_id)
    AND (NOT coalesce(_open_only, false) OR e.status = 'open')
  ORDER BY (e.status = 'open') DESC, e.opened_at DESC
  LIMIT least(greatest(coalesce(_limit, 50), 1), 200)
$$;

-- Merging patients now also moves encounters, allergies and documents.
CREATE OR REPLACE FUNCTION public.merge_patients(_keep_id UUID, _merge_id UUID, _reason TEXT)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE keep_p public.patients; merge_p public.patients;
BEGIN
  SELECT * INTO keep_p FROM public.patients WHERE id = _keep_id FOR UPDATE;
  SELECT * INTO merge_p FROM public.patients WHERE id = _merge_id FOR UPDATE;
  IF keep_p.id IS NULL OR merge_p.id IS NULL OR keep_p.id = merge_p.id THEN RAISE EXCEPTION 'INVALID_PATIENTS'; END IF;
  IF keep_p.practice_id <> merge_p.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: patient'; END IF;
  IF NOT public.has_practice_role(keep_p.practice_id, ARRAY['owner', 'manager']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF keep_p.status <> 'active' OR merge_p.status <> 'active' THEN RAISE EXCEPTION 'ALREADY_MERGED'; END IF;
  IF length(btrim(coalesce(_reason, ''))) < 3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;

  PERFORM set_config('clinithetics.merging', 'on', true);
  UPDATE public.appointments SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.medical_records SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.encounters SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.prescriptions SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.patient_allergies SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.patient_documents SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.invoices SET patient_id = _keep_id WHERE patient_id = _merge_id;
  UPDATE public.patient_contacts SET patient_id = _keep_id WHERE patient_id = _merge_id;
  PERFORM set_config('clinithetics.merging', 'off', true);

  -- Portal links move but must be verified again (the kept record has more data).
  DELETE FROM public.patient_portal_links l
  WHERE l.patient_id = _merge_id
    AND EXISTS (SELECT 1 FROM public.patient_portal_links k WHERE k.patient_id = _keep_id AND k.user_id = l.user_id);
  UPDATE public.patient_portal_links SET patient_id = _keep_id, status = 'pending', verified_by = NULL, verified_at = NULL
  WHERE patient_id = _merge_id;

  -- Keep identifiers the surviving record lacks.
  UPDATE public.patients SET
    date_of_birth = coalesce(date_of_birth, merge_p.date_of_birth),
    phone_e164 = coalesce(phone_e164, merge_p.phone_e164),
    email = coalesce(email, merge_p.email),
    id_type = CASE WHEN id_type = 'none' THEN merge_p.id_type ELSE id_type END,
    id_number = CASE WHEN id_type = 'none' THEN merge_p.id_number ELSE id_number END
  WHERE id = _keep_id;

  UPDATE public.patients SET status = 'merged', merged_into = _keep_id WHERE id = _merge_id;
  PERFORM public.write_audit_event(keep_p.practice_id, 'patients.merge', 'patients', _keep_id,
    jsonb_build_object('merged_patient_id', _merge_id, 'reason', btrim(_reason)));
END $$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.start_encounter(uuid)',
    'public.start_walk_in_encounter(uuid, uuid, text)',
    'public.sign_encounter(uuid)',
    'public.amend_encounter(uuid, text)',
    'public.search_icd10(text, integer)',
    'public.log_document_view(uuid)',
    'public.encounter_print_details(uuid)',
    'public.my_signed_encounters()',
    'public.practice_encounters(uuid, uuid, boolean, integer)',
    'public.can_read_encounter(uuid)',
    'public.can_record_vitals(uuid)',
    'public.is_encounter_clinician(uuid)',
    'public.is_portal_signed_encounter(uuid)',
    'public.encounter_is_signed(uuid)',
    'public.can_use_clinical_folder(text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.lock_signed_encounter() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_signed_encounter_children() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_signed_notes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_signed_prescriptions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refuse_delete() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_merge_move(jsonb, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.try_uuid(text) FROM PUBLIC, anon;
