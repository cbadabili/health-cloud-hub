-- Increment 2 front desk: visit lifecycle and explicit appointment timing.
-- Existing scheduled visits become booked before the new status constraint is applied.

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS in_room_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_reason TEXT,
  ADD COLUMN IF NOT EXISTS booked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
UPDATE public.appointments SET status = 'booked' WHERE status = 'scheduled';
ALTER TABLE public.appointments ALTER COLUMN status SET DEFAULT 'booked';
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('booked', 'checked_in', 'in_room', 'completed', 'cancelled', 'no_show'));

UPDATE public.appointments
SET ends_at = appointment_date + interval '30 minutes'
WHERE ends_at IS NULL;
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_ends_after_start_check;
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_ends_after_start_check CHECK (ends_at > appointment_date);
ALTER TABLE public.appointments ALTER COLUMN ends_at SET NOT NULL;

-- Provider availability is stored as practice-local wall-clock time.
CREATE TABLE IF NOT EXISTS public.provider_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE RESTRICT,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);
CREATE INDEX IF NOT EXISTS idx_provider_availability_lookup
  ON public.provider_availability (practice_id, provider_id, site_id, weekday);

CREATE TABLE IF NOT EXISTS public.availability_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE RESTRICT,
  date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((start_time IS NULL) = (end_time IS NULL)),
  CHECK (start_time IS NULL OR end_time > start_time)
);
CREATE INDEX IF NOT EXISTS idx_availability_exceptions_lookup
  ON public.availability_exceptions (practice_id, provider_id, date);

-- The generic integrity trigger checks provider_id/site_id from each row's JSON shape.
DROP TRIGGER IF EXISTS enforce_same_practice ON public.provider_availability;
CREATE TRIGGER enforce_same_practice BEFORE INSERT OR UPDATE ON public.provider_availability
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice();
DROP TRIGGER IF EXISTS enforce_same_practice ON public.availability_exceptions;
CREATE TRIGGER enforce_same_practice BEFORE INSERT OR UPDATE ON public.availability_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice();

DROP TRIGGER IF EXISTS audit_row_change ON public.provider_availability;
CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.provider_availability
  FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();
DROP TRIGGER IF EXISTS audit_row_change ON public.availability_exceptions;
CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.availability_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.audit_row_change();

DROP TRIGGER IF EXISTS update_provider_availability_updated_at ON public.provider_availability;
CREATE TRIGGER update_provider_availability_updated_at BEFORE UPDATE ON public.provider_availability
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_availability_exceptions_updated_at ON public.availability_exceptions;
CREATE TRIGGER update_availability_exceptions_updated_at BEFORE UPDATE ON public.availability_exceptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.provider_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_exceptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_availability_read ON public.provider_availability;
CREATE POLICY provider_availability_read ON public.provider_availability FOR SELECT TO authenticated
  USING (public.has_practice_role(practice_id));
DROP POLICY IF EXISTS provider_availability_insert ON public.provider_availability;
CREATE POLICY provider_availability_insert ON public.provider_availability FOR INSERT TO authenticated
  WITH CHECK (
    public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id)
      AND public.is_practice_clinician(practice_id)
      AND public.can_access_site(site_id, ARRAY['clinician']::public.practice_role[]))
  );
DROP POLICY IF EXISTS provider_availability_update ON public.provider_availability;
CREATE POLICY provider_availability_update ON public.provider_availability FOR UPDATE TO authenticated
  USING (
    public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id)
      AND public.is_practice_clinician(practice_id)
      AND public.can_access_site(site_id, ARRAY['clinician']::public.practice_role[]))
  )
  WITH CHECK (
    public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id)
      AND public.is_practice_clinician(practice_id)
      AND public.can_access_site(site_id, ARRAY['clinician']::public.practice_role[]))
  );
DROP POLICY IF EXISTS provider_availability_delete ON public.provider_availability;
CREATE POLICY provider_availability_delete ON public.provider_availability FOR DELETE TO authenticated
  USING (
    public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id)
      AND public.is_practice_clinician(practice_id)
      AND public.can_access_site(site_id, ARRAY['clinician']::public.practice_role[]))
  );

DROP POLICY IF EXISTS availability_exceptions_read ON public.availability_exceptions;
CREATE POLICY availability_exceptions_read ON public.availability_exceptions FOR SELECT TO authenticated
  USING (public.has_practice_role(practice_id));
DROP POLICY IF EXISTS availability_exceptions_insert ON public.availability_exceptions;
CREATE POLICY availability_exceptions_insert ON public.availability_exceptions FOR INSERT TO authenticated
  WITH CHECK (
    public.has_practice_role(practice_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id) AND public.is_practice_clinician(practice_id))
  );
DROP POLICY IF EXISTS availability_exceptions_update ON public.availability_exceptions;
CREATE POLICY availability_exceptions_update ON public.availability_exceptions FOR UPDATE TO authenticated
  USING (
    public.has_practice_role(practice_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id) AND public.is_practice_clinician(practice_id))
  )
  WITH CHECK (
    public.has_practice_role(practice_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id) AND public.is_practice_clinician(practice_id))
  );
DROP POLICY IF EXISTS availability_exceptions_delete ON public.availability_exceptions;
CREATE POLICY availability_exceptions_delete ON public.availability_exceptions FOR DELETE TO authenticated
  USING (
    public.has_practice_role(practice_id, ARRAY['owner', 'manager']::public.practice_role[])
    OR (provider_id = public.my_provider_id(practice_id) AND public.is_practice_clinician(practice_id))
  );

REVOKE ALL ON public.provider_availability, public.availability_exceptions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.provider_availability, public.availability_exceptions TO authenticated;

-- Serialize scheduling by resource, then reject true interval overlaps.
CREATE OR REPLACE FUNCTION public.lock_and_check_appointment_slot(
  _provider_id UUID, _room_id UUID, _starts_at TIMESTAMPTZ, _ends_at TIMESTAMPTZ, _exclude_id UUID
)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE room_is_exclusive BOOLEAN;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('provider:' || _provider_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.provider_id = _provider_id
      AND a.id IS DISTINCT FROM _exclude_id
      AND a.status NOT IN ('cancelled', 'no_show')
      AND a.appointment_date < _ends_at
      AND a.ends_at > _starts_at
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN';
  END IF;

  IF _room_id IS NULL THEN RETURN; END IF;
  SELECT r.exclusive INTO room_is_exclusive FROM public.rooms r WHERE r.id = _room_id;
  IF NOT coalesce(room_is_exclusive, false) THEN RETURN; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('room:' || _room_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.room_id = _room_id
      AND a.id IS DISTINCT FROM _exclude_id
      AND a.status NOT IN ('cancelled', 'no_show')
      AND a.appointment_date < _ends_at
      AND a.ends_at > _starts_at
  ) THEN
    RAISE EXCEPTION 'ROOM_TAKEN';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.lock_and_check_appointment_slot(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, UUID)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_appointment_slot()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IN ('cancelled', 'no_show') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status NOT IN ('cancelled', 'no_show')
       AND NEW.appointment_date IS NOT DISTINCT FROM OLD.appointment_date
       AND NEW.ends_at IS NOT DISTINCT FROM OLD.ends_at
       AND NEW.provider_id IS NOT DISTINCT FROM OLD.provider_id
       AND NEW.room_id IS NOT DISTINCT FROM OLD.room_id THEN
      RETURN NEW;
    END IF;
  END IF;
  PERFORM public.lock_and_check_appointment_slot(
    NEW.provider_id, NEW.room_id, NEW.appointment_date, NEW.ends_at,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD.id ELSE NULL END
  );
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_appointment_slot() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zz_appointment_slot_clash ON public.appointments;
CREATE TRIGGER zz_appointment_slot_clash
  BEFORE INSERT OR UPDATE OF appointment_date, ends_at, provider_id, room_id, status ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_appointment_slot();

-- A dated exception takes precedence over weekly hours. A full-day exception
-- closes the date; timed exceptions define the only intervals open that day.
CREATE OR REPLACE FUNCTION public.provider_is_available(
  _provider_id UUID, _site_id UUID, _starts_at TIMESTAMPTZ, _ends_at TIMESTAMPTZ
)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  site_timezone TEXT;
  local_start TIMESTAMP;
  local_end TIMESTAMP;
  local_date DATE;
BEGIN
  IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at <= _starts_at THEN RETURN false; END IF;
  SELECT p.timezone INTO site_timezone
  FROM public.sites s JOIN public.practices p ON p.id = s.practice_id
  WHERE s.id = _site_id AND s.active;
  IF site_timezone IS NULL THEN RETURN false; END IF;

  local_start := _starts_at AT TIME ZONE site_timezone;
  local_end := _ends_at AT TIME ZONE site_timezone;
  local_date := local_start::date;
  IF local_end::date <> local_date THEN RETURN false; END IF;

  IF EXISTS (
    SELECT 1 FROM public.availability_exceptions e
    WHERE e.provider_id = _provider_id AND e.date = local_date
      AND e.start_time IS NULL
  ) THEN RETURN false; END IF;

  IF EXISTS (
    SELECT 1 FROM public.availability_exceptions e
    WHERE e.provider_id = _provider_id AND e.date = local_date
      AND e.start_time IS NOT NULL
  ) THEN
    RETURN EXISTS (
      SELECT 1 FROM public.availability_exceptions e
      WHERE e.provider_id = _provider_id AND e.date = local_date
        AND e.start_time IS NOT NULL
        AND local_start::time >= e.start_time AND local_end::time <= e.end_time
    );
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.provider_availability a
    WHERE a.provider_id = _provider_id AND a.site_id = _site_id
      AND a.weekday = extract(dow FROM local_start)::smallint
      AND local_start::time >= a.start_time AND local_end::time <= a.end_time
  );
END $$;
REVOKE ALL ON FUNCTION public.provider_is_available(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.staff_book_appointment(
  _patient_id UUID, _provider_id UUID, _site_id UUID, _room_id UUID,
  _starts_at TIMESTAMPTZ, _minutes INTEGER, _type TEXT, _reason TEXT, _force BOOLEAN DEFAULT false
)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller UUID := auth.uid();
  patient_practice UUID;
  provider_practice UUID;
  site_practice UUID;
  room_site UUID;
  new_id UUID;
  appointment_end TIMESTAMPTZ;
  clean_reason TEXT := btrim(coalesce(_reason, ''));
  staff_roles public.practice_role[] := ARRAY['owner', 'manager', 'receptionist', 'nurse', 'clinician']::public.practice_role[];
  force_override BOOLEAN := coalesce(_force, false);
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT p.practice_id INTO patient_practice FROM public.patients p WHERE p.id = _patient_id AND p.status = 'active';
  SELECT p.practice_id INTO provider_practice FROM public.providers p
    JOIN public.staff_memberships m ON m.id = p.membership_id AND m.active
    WHERE p.id = _provider_id AND p.active AND public.is_verified_doctor(p.user_id);
  SELECT s.practice_id INTO site_practice FROM public.sites s WHERE s.id = _site_id AND s.active;
  IF patient_practice IS NULL OR provider_practice IS NULL OR site_practice IS NULL THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF patient_practice <> provider_practice OR provider_practice <> site_practice THEN
    RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE';
  END IF;
  IF NOT public.can_access_row(patient_practice, _site_id, staff_roles) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF public.has_practice_role(patient_practice, ARRAY['clinician']::public.practice_role[])
     AND NOT public.is_practice_clinician(patient_practice)
     AND NOT public.has_practice_role(patient_practice, ARRAY['owner', 'manager', 'receptionist', 'nurse']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF force_override AND NOT public.can_access_row(patient_practice, _site_id,
       ARRAY['owner', 'manager', 'receptionist']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF _room_id IS NOT NULL THEN
    SELECT r.site_id INTO room_site FROM public.rooms r
      WHERE r.id = _room_id AND r.practice_id = patient_practice AND r.active;
    IF room_site IS NULL THEN RAISE EXCEPTION 'ROOM_NOT_FOUND'; END IF;
    IF room_site <> _site_id THEN RAISE EXCEPTION 'INVALID_ROOM'; END IF;
  END IF;
  IF _minutes IS NULL OR _minutes NOT BETWEEN 5 AND 480 THEN RAISE EXCEPTION 'INVALID_DURATION'; END IF;
  IF _type IS NULL OR _type NOT IN ('in_person', 'telehealth') THEN RAISE EXCEPTION 'INVALID_APPOINTMENT_TYPE'; END IF;
  IF length(clean_reason) < 3 OR length(clean_reason) > 1000 THEN RAISE EXCEPTION 'INVALID_REASON'; END IF;
  IF _starts_at IS NULL OR _starts_at < now() - interval '5 minutes' THEN RAISE EXCEPTION 'TIME_IN_PAST'; END IF;
  IF _starts_at > now() + interval '1 year' THEN RAISE EXCEPTION 'TOO_FAR_AHEAD'; END IF;

  appointment_end := _starts_at + make_interval(mins => _minutes);
  IF NOT force_override AND NOT public.provider_is_available(_provider_id, _site_id, _starts_at, appointment_end) THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY';
  END IF;

  INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, room_id, appointment_date,
                                   ends_at, appointment_type, status, reason_for_visit, booked_by)
  VALUES (patient_practice, _site_id, _patient_id, _provider_id, _room_id, _starts_at,
          appointment_end, _type, 'booked', clean_reason, caller)
  RETURNING id INTO new_id;
  IF force_override THEN
    PERFORM public.write_audit_event(patient_practice, 'appointment.availability_override', 'appointments', new_id,
      jsonb_build_object('availability_override', true));
  END IF;
  PERFORM public.write_audit_event(patient_practice, 'appointment.booked', 'appointments', new_id,
    jsonb_build_object('changed', jsonb_build_array('appointment_date', 'ends_at', 'status')));
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.reschedule_appointment(
  _id UUID, _starts_at TIMESTAMPTZ, _minutes INTEGER, _room_id UUID
)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  appt public.appointments;
  room_site UUID;
  appointment_end TIMESTAMPTZ;
  staff_roles public.practice_role[] := ARRAY['owner', 'manager', 'receptionist', 'nurse', 'clinician']::public.practice_role[];
BEGIN
  SELECT * INTO appt FROM public.appointments a WHERE a.id = _id FOR UPDATE;
  IF appt.id IS NULL OR NOT public.can_access_row(appt.practice_id, appt.site_id, staff_roles) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF appt.status <> 'booked' THEN RAISE EXCEPTION 'ONLY_BOOKED_APPOINTMENTS'; END IF;
  IF public.has_practice_role(appt.practice_id, ARRAY['clinician']::public.practice_role[])
     AND NOT public.is_practice_clinician(appt.practice_id)
     AND NOT public.has_practice_role(appt.practice_id, ARRAY['owner', 'manager', 'receptionist', 'nurse']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF _minutes IS NULL OR _minutes NOT BETWEEN 5 AND 480 THEN RAISE EXCEPTION 'INVALID_DURATION'; END IF;
  IF _starts_at IS NULL OR _starts_at < now() - interval '5 minutes' THEN RAISE EXCEPTION 'TIME_IN_PAST'; END IF;
  IF _starts_at > now() + interval '1 year' THEN RAISE EXCEPTION 'TOO_FAR_AHEAD'; END IF;
  IF _room_id IS NOT NULL THEN
    SELECT r.site_id INTO room_site FROM public.rooms r
      WHERE r.id = _room_id AND r.practice_id = appt.practice_id AND r.active;
    IF room_site IS NULL THEN RAISE EXCEPTION 'ROOM_NOT_FOUND'; END IF;
    IF room_site <> appt.site_id THEN RAISE EXCEPTION 'INVALID_ROOM'; END IF;
  END IF;
  appointment_end := _starts_at + make_interval(mins => _minutes);
  IF NOT public.provider_is_available(appt.provider_id, appt.site_id, _starts_at, appointment_end) THEN
    RAISE EXCEPTION 'OUTSIDE_AVAILABILITY';
  END IF;
  UPDATE public.appointments SET appointment_date = _starts_at, ends_at = appointment_end, room_id = _room_id
    WHERE id = appt.id;
  PERFORM public.write_audit_event(appt.practice_id, 'appointment.rescheduled', 'appointments', appt.id,
    jsonb_build_object('changed', jsonb_build_array('appointment_date', 'ends_at', 'room_id')));
END $$;

CREATE OR REPLACE FUNCTION public.set_appointment_status(_id UUID, _status TEXT, _reason TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  appt public.appointments;
  clean_reason TEXT := btrim(coalesce(_reason, ''));
  allowed BOOLEAN := false;
  staff_roles public.practice_role[] := ARRAY['owner', 'manager', 'receptionist', 'nurse', 'clinician']::public.practice_role[];
BEGIN
  SELECT * INTO appt FROM public.appointments a WHERE a.id = _id FOR UPDATE;
  IF appt.id IS NULL OR NOT public.can_access_row(appt.practice_id, appt.site_id, staff_roles) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF public.has_practice_role(appt.practice_id, ARRAY['clinician']::public.practice_role[])
     AND NOT public.is_practice_clinician(appt.practice_id)
     AND NOT public.has_practice_role(appt.practice_id, ARRAY['owner', 'manager', 'receptionist', 'nurse']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  allowed := (appt.status = 'booked' AND _status IN ('checked_in', 'cancelled', 'no_show'))
          OR (appt.status = 'checked_in' AND _status IN ('in_room', 'cancelled'))
          OR (appt.status = 'in_room' AND _status = 'completed');
  IF NOT allowed THEN RAISE EXCEPTION 'INVALID_STATUS_TRANSITION'; END IF;
  IF _status = 'cancelled' AND length(clean_reason) = 0 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;

  UPDATE public.appointments SET
    status = _status,
    cancelled_reason = CASE WHEN _status = 'cancelled' THEN clean_reason ELSE cancelled_reason END,
    checked_in_at = CASE WHEN _status = 'checked_in' THEN now() ELSE checked_in_at END,
    in_room_at = CASE WHEN _status = 'in_room' THEN now() ELSE in_room_at END,
    completed_at = CASE WHEN _status = 'completed' THEN now() ELSE completed_at END
  WHERE id = appt.id;
  PERFORM public.write_audit_event(appt.practice_id, 'appointment.status_changed', 'appointments', appt.id,
    jsonb_build_object('changed', jsonb_build_array('status')));
END $$;

CREATE OR REPLACE FUNCTION public.practice_diary(_practice_id UUID, _from TIMESTAMPTZ, _to TIMESTAMPTZ, _site_id UUID DEFAULT NULL)
RETURNS TABLE (
  id UUID, patient_id UUID, patient_name TEXT, provider_id UUID, provider_name TEXT,
  site_id UUID, site_name TEXT, room_id UUID, room_name TEXT, appointment_date TIMESTAMPTZ,
  ends_at TIMESTAMPTZ, appointment_type TEXT, status TEXT, reason_for_visit TEXT,
  checked_in_at TIMESTAMPTZ, in_room_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, cancelled_reason TEXT
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE staff_roles public.practice_role[] := ARRAY['owner', 'manager', 'receptionist', 'nurse', 'clinician']::public.practice_role[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF _from IS NULL OR _to IS NULL OR _to <= _from OR _to - _from > interval '31 days' THEN RAISE EXCEPTION 'INVALID_RANGE'; END IF;
  IF _site_id IS NOT NULL AND NOT public.can_access_site(_site_id, staff_roles) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF NOT public.has_practice_role(_practice_id, staff_roles) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  PERFORM public.write_audit_event(_practice_id, 'appointment.diary_viewed', 'appointments', NULL,
    jsonb_build_object('site_id', _site_id));
  RETURN QUERY
  SELECT a.id, a.patient_id, concat_ws(' ', p.first_name, p.last_name), a.provider_id, pr.display_name,
         a.site_id, s.name, a.room_id, r.name, a.appointment_date, a.ends_at,
         a.appointment_type, a.status, a.reason_for_visit, a.checked_in_at, a.in_room_at, a.completed_at, a.cancelled_reason
  FROM public.appointments a
  JOIN public.patients p ON p.id = a.patient_id
  JOIN public.providers pr ON pr.id = a.provider_id
  JOIN public.sites s ON s.id = a.site_id
  LEFT JOIN public.rooms r ON r.id = a.room_id
  WHERE a.practice_id = _practice_id
    AND a.appointment_date < _to AND a.ends_at > _from
    AND (_site_id IS NULL OR a.site_id = _site_id)
    AND public.can_access_row(a.practice_id, a.site_id, staff_roles)
  ORDER BY a.appointment_date, pr.display_name, p.last_name, p.first_name;
END $$;

-- The patient portal keeps its public signatures, but now observes availability,
-- interval clashes and the booked status.
CREATE OR REPLACE FUNCTION public.provider_booked_slots(_provider_id UUID, _from TIMESTAMPTZ, _to TIMESTAMPTZ)
RETURNS SETOF TIMESTAMPTZ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF _from IS NULL OR _to IS NULL OR _to <= _from OR _to - _from > interval '7 days' THEN RAISE EXCEPTION 'INVALID_RANGE'; END IF;
  RETURN QUERY SELECT a.appointment_date FROM public.appointments a
    WHERE a.provider_id = _provider_id
      AND a.status NOT IN ('cancelled', 'no_show')
      AND a.appointment_date < _to AND a.ends_at > _from
    ORDER BY a.appointment_date;
END $$;

CREATE OR REPLACE FUNCTION public.book_appointment(_provider_id UUID, _starts_at TIMESTAMPTZ, _reason TEXT)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller UUID := auth.uid();
  clean_reason TEXT := btrim(coalesce(_reason, ''));
  prov public.providers;
  patient UUID;
  site UUID;
  prof public.profiles;
  new_id UUID;
  appointment_end TIMESTAMPTZ;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF NOT public.has_role(caller, 'patient') THEN RAISE EXCEPTION 'ONLY_PATIENTS_CAN_BOOK'; END IF;
  SELECT p.* INTO prov FROM public.providers p JOIN public.staff_memberships m ON m.id = p.membership_id
    WHERE p.id = _provider_id AND p.active AND m.active AND public.is_verified_doctor(p.user_id);
  IF prov.id IS NULL THEN RAISE EXCEPTION 'DOCTOR_NOT_AVAILABLE'; END IF;
  IF _starts_at IS NULL OR _starts_at <= now() THEN RAISE EXCEPTION 'TIME_IN_PAST'; END IF;
  IF _starts_at > now() + interval '1 year' THEN RAISE EXCEPTION 'TOO_FAR_AHEAD'; END IF;
  IF length(clean_reason) < 3 OR length(clean_reason) > 1000 THEN RAISE EXCEPTION 'INVALID_REASON'; END IF;
  appointment_end := _starts_at + interval '30 minutes';
  SELECT s.id INTO site FROM public.sites s
    WHERE s.practice_id = prov.practice_id AND s.active
      AND public.provider_is_available(_provider_id, s.id, _starts_at, appointment_end)
    ORDER BY s.created_at, s.id LIMIT 1;
  IF site IS NULL THEN RAISE EXCEPTION 'OUTSIDE_AVAILABILITY'; END IF;

  SELECT l.patient_id INTO patient
  FROM public.patient_portal_links l JOIN public.patients p ON p.id = l.patient_id
  WHERE l.user_id = caller AND l.practice_id = prov.practice_id AND p.status = 'active'
  ORDER BY (l.status = 'verified') DESC, l.created_at LIMIT 1;
  IF patient IS NULL THEN
    SELECT * INTO prof FROM public.profiles WHERE user_id = caller;
    INSERT INTO public.patients (practice_id, first_name, last_name, email, source, created_by)
    VALUES (prov.practice_id, coalesce(nullif(btrim(prof.first_name), ''), 'Unknown'),
            coalesce(nullif(btrim(prof.last_name), ''), 'Unknown'), nullif(lower(prof.email), ''), 'portal', caller)
    RETURNING id INTO patient;
    INSERT INTO public.patient_portal_links (practice_id, patient_id, user_id, status)
    VALUES (prov.practice_id, patient, caller, 'pending');
  END IF;

  INSERT INTO public.appointments (practice_id, site_id, patient_id, provider_id, appointment_date, ends_at,
                                   appointment_type, status, reason_for_visit, booked_by)
  VALUES (prov.practice_id, site, patient, _provider_id, _starts_at, appointment_end,
          'in_person', 'booked', clean_reason, caller)
  RETURNING id INTO new_id;
  PERFORM public.write_audit_event(prov.practice_id, 'appointment.portal_booked', 'appointments', new_id,
    jsonb_build_object('changed', jsonb_build_array('appointment_date', 'ends_at', 'status')));
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.cancel_my_appointment(_appointment_id UUID)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE practice UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  UPDATE public.appointments a SET status = 'cancelled', cancelled_reason = 'Cancelled by patient', updated_at = now()
  WHERE a.id = _appointment_id AND public.is_portal_patient(a.patient_id)
    AND a.status = 'booked' AND a.appointment_date > now()
  RETURNING a.practice_id INTO practice;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_CANCELLABLE'; END IF;
  PERFORM public.write_audit_event(practice, 'appointment.portal_cancelled', 'appointments', _appointment_id,
    jsonb_build_object('changed', jsonb_build_array('status')));
END $$;

-- All appointment writes go through the audited, transition-aware RPCs.
REVOKE INSERT, UPDATE, DELETE ON public.appointments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.appointments TO authenticated;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.staff_book_appointment(uuid, uuid, uuid, uuid, timestamptz, integer, text, text, boolean)',
    'public.reschedule_appointment(uuid, timestamptz, integer, uuid)',
    'public.set_appointment_status(uuid, text, text)',
    'public.practice_diary(uuid, timestamptz, timestamptz, uuid)',
    'public.provider_booked_slots(uuid, timestamptz, timestamptz)',
    'public.book_appointment(uuid, timestamptz, text)',
    'public.cancel_my_appointment(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;
