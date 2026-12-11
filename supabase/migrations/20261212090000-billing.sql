-- Increment 4: billing, payments and the cashier.
--
-- * tariff_items: the practice's price list.
-- * invoices are drafts until issued. Issuing gives the next number in the
--   practice's sequence (no gaps, no duplicates, even under load) and locks the
--   invoice. Lines keep a copy of the code, description and price used.
-- * Mistakes on an issued invoice are corrected with credit notes, never edits
--   or deletes. Cancelling = crediting the whole open balance.
-- * payments are recorded against one invoice (cash, card, EFT, medical aid).
--   A repeated submission with the same idempotency key returns the first
--   payment instead of charging twice. Owners and managers can void a payment
--   with a reason; nothing is deleted.
-- * cashier_sessions: a cashier opens with a float and closes with the counted
--   cash; the expected cash and the difference are recorded. Cash can only be
--   taken in an open session.
-- * Roles: owners, managers, billers and receptionists bill and take payments;
--   only owners and managers credit, cancel and void.
-- * The portal sees issued invoices with their balance, never drafts.
--
-- Medical-aid claims are out of scope for the pilot (Increment 5): invoices
-- record the scheme and member number so claims can be submitted by hand.

-- 1. Price list ----------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tariff_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  code TEXT NOT NULL CHECK (code ~ '^[A-Za-z0-9._-]{1,20}$'),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 200),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0 AND unit_price <= 1000000),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (practice_id, code)
);

-- 2. Invoices --------------------------------------------------------------------------

-- Old statuses become the new ones. "pending" and "overdue" were unpaid invoices.
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
UPDATE public.invoices SET status = CASE WHEN status IN ('paid', 'cancelled') THEN status ELSE 'issued' END
WHERE status NOT IN ('draft', 'issued', 'part_paid', 'paid', 'cancelled');
ALTER TABLE public.invoices
  ALTER COLUMN status SET DEFAULT 'draft',
  ALTER COLUMN invoice_number DROP NOT NULL,
  ALTER COLUMN provider_id DROP NOT NULL,
  ALTER COLUMN amount SET DEFAULT 0,
  ADD COLUMN IF NOT EXISTS encounter_id UUID REFERENCES public.encounters(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS issued_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS medical_aid_scheme TEXT CHECK (medical_aid_scheme IS NULL OR length(btrim(medical_aid_scheme)) BETWEEN 1 AND 120),
  ADD COLUMN IF NOT EXISTS member_number TEXT CHECK (member_number IS NULL OR length(btrim(member_number)) BETWEEN 1 AND 40),
  ADD COLUMN IF NOT EXISTS cancelled_reason TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 8 AND 100);
-- Legacy rows were issued when they were created.
UPDATE public.invoices SET issued_at = created_at WHERE issued_at IS NULL AND status <> 'draft';
ALTER TABLE public.invoices ADD CONSTRAINT invoices_status_check
  CHECK (status IN ('draft', 'issued', 'part_paid', 'paid', 'cancelled'));
ALTER TABLE public.invoices ADD CONSTRAINT invoices_amount_check CHECK (amount >= 0);
ALTER TABLE public.invoices ADD CONSTRAINT invoices_issued_numbered
  CHECK (status IN ('draft', 'cancelled') OR invoice_number IS NOT NULL);  -- a discarded draft has no number
CREATE UNIQUE INDEX IF NOT EXISTS uq_invoices_idempotency ON public.invoices (practice_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_invoices_patient ON public.invoices (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_practice_status ON public.invoices (practice_id, status, created_at DESC);

-- One counter per practice. Existing numbers that end in digits are respected.
CREATE TABLE IF NOT EXISTS public.invoice_counters (
  practice_id UUID PRIMARY KEY REFERENCES public.practices(id) ON DELETE RESTRICT,
  last_invoice INTEGER NOT NULL DEFAULT 0,
  last_credit_note INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.invoice_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  tariff_item_id UUID REFERENCES public.tariff_items(id) ON DELETE RESTRICT,
  code TEXT CHECK (code IS NULL OR length(code) <= 20),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 200),
  icd10_code TEXT REFERENCES public.icd10_codes(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 10000),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0 AND unit_price <= 1000000),
  line_total NUMERIC(14,2) GENERATED ALWAYS AS (round(quantity * unit_price, 2)) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice ON public.invoice_lines (invoice_id, created_at);

CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  credit_number TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 500),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (practice_id, credit_number)
);
CREATE INDEX IF NOT EXISTS idx_credit_notes_invoice ON public.credit_notes (invoice_id);

-- 3. Cashier and payments ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.cashier_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE RESTRICT,
  opened_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opening_float NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (opening_float >= 0 AND opening_float <= 1000000),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expected_cash NUMERIC(12,2),
  counted_cash NUMERIC(12,2) CHECK (counted_cash IS NULL OR counted_cash >= 0),
  variance NUMERIC(12,2),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cashier_sessions_closed_consistent CHECK ((closed_at IS NULL) = (counted_cash IS NULL))
);
-- One open drawer per person per site.
CREATE UNIQUE INDEX IF NOT EXISTS uq_cashier_one_open ON public.cashier_sessions (practice_id, site_id, opened_by) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES public.practices(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  cashier_session_id UUID REFERENCES public.cashier_sessions(id) ON DELETE RESTRICT,
  method TEXT NOT NULL CHECK (method IN ('cash', 'card', 'eft', 'medical_aid')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reference TEXT CHECK (reference IS NULL OR length(btrim(reference)) BETWEEN 1 AND 100),
  receipt_number TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  received_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  idempotency_key TEXT CHECK (idempotency_key IS NULL OR length(idempotency_key) BETWEEN 8 AND 100),
  voided_at TIMESTAMPTZ,
  voided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payments_void_consistent CHECK ((voided_at IS NULL) = (void_reason IS NULL)),
  CONSTRAINT payments_cash_in_session CHECK (method <> 'cash' OR cashier_session_id IS NOT NULL),
  UNIQUE (practice_id, receipt_number)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_idempotency ON public.payments (practice_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_session ON public.payments (cashier_session_id);
CREATE INDEX IF NOT EXISTS idx_payments_practice_time ON public.payments (practice_id, received_at);

ALTER TABLE public.invoice_counters ADD COLUMN IF NOT EXISTS last_receipt INTEGER NOT NULL DEFAULT 0;

-- 4. Integrity, audit, updated_at --------------------------------------------------

-- Same-practice checks for the new references (invoice_id, cashier_session_id, tariff_item_id).
CREATE OR REPLACE FUNCTION public.enforce_same_practice_billing()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE row_json JSONB := to_jsonb(NEW); ref_practice UUID;
BEGIN
  IF row_json ? 'invoice_id' AND row_json->>'invoice_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.invoices WHERE id = (row_json->>'invoice_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: invoice'; END IF;
  END IF;
  IF row_json ? 'cashier_session_id' AND row_json->>'cashier_session_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.cashier_sessions WHERE id = (row_json->>'cashier_session_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: cashier session'; END IF;
  END IF;
  IF row_json ? 'tariff_item_id' AND row_json->>'tariff_item_id' IS NOT NULL THEN
    SELECT practice_id INTO ref_practice FROM public.tariff_items WHERE id = (row_json->>'tariff_item_id')::uuid;
    IF ref_practice IS DISTINCT FROM NEW.practice_id THEN RAISE EXCEPTION 'CROSS_PRACTICE_REFERENCE: tariff item'; END IF;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['tariff_items', 'invoice_lines', 'credit_notes', 'cashier_sessions', 'payments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS enforce_same_practice ON public.%I', t);
    EXECUTE format('CREATE TRIGGER enforce_same_practice BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS audit_row_change ON public.%I', t);
    EXECUTE format('CREATE TRIGGER audit_row_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_row_change()', t);
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', t);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['invoice_lines', 'credit_notes', 'payments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS enforce_same_practice_billing ON public.%I', t);
    EXECUTE format('CREATE TRIGGER enforce_same_practice_billing BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_same_practice_billing()', t);
  END LOOP;
END $$;

-- Money records are never deleted.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['invoices', 'credit_notes', 'payments', 'cashier_sessions'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS refuse_delete ON public.%I', t);
    EXECUTE format('CREATE TRIGGER refuse_delete BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.refuse_delete()', t);
  END LOOP;
END $$;

-- 5. Balances and locking ---------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.invoice_balance(_invoice_id UUID)
RETURNS NUMERIC LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN i.status IN ('draft', 'cancelled') THEN 0
              WHEN i.status = 'paid' AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.invoice_id = i.id) THEN 0  -- paid before this system
              ELSE greatest(i.amount
                - coalesce((SELECT sum(c.amount) FROM public.credit_notes c WHERE c.invoice_id = i.id), 0)
                - coalesce((SELECT sum(p.amount) FROM public.payments p WHERE p.invoice_id = i.id AND p.voided_at IS NULL), 0), 0)
         END
  FROM public.invoices i WHERE i.id = _invoice_id
$$;

-- Status follows the money: called after every payment, void and credit.
CREATE OR REPLACE FUNCTION public.refresh_invoice_status(_invoice_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv public.invoices; paid NUMERIC; credited NUMERIC; new_status TEXT;
BEGIN
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id;
  IF inv.status IN ('draft', 'cancelled') THEN RETURN; END IF;
  paid := coalesce((SELECT sum(amount) FROM public.payments WHERE invoice_id = _invoice_id AND voided_at IS NULL), 0);
  credited := coalesce((SELECT sum(amount) FROM public.credit_notes WHERE invoice_id = _invoice_id), 0);
  new_status := CASE WHEN paid + credited >= inv.amount AND paid > 0 THEN 'paid'
                     WHEN paid + credited >= inv.amount THEN 'cancelled'
                     WHEN paid > 0 THEN 'part_paid'
                     ELSE 'issued' END;
  IF new_status IS DISTINCT FROM inv.status THEN
    PERFORM set_config('clinithetics.billing', 'on', true);
    UPDATE public.invoices SET status = new_status,
      paid_date = CASE WHEN new_status = 'paid' THEN CURRENT_DATE ELSE NULL END
    WHERE id = _invoice_id;
    PERFORM set_config('clinithetics.billing', 'off', true);
  END IF;
END $$;

-- Drafts recompute their total from the lines; issued invoices never change
-- except through the billing functions (which set clinithetics.billing).
CREATE OR REPLACE FUNCTION public.lock_issued_invoice()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF coalesce(current_setting('clinithetics.billing', true), '') = 'on' THEN RETURN NEW; END IF;
  IF public.is_merge_move(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  IF OLD.status <> 'draft' THEN RAISE EXCEPTION 'INVOICE_LOCKED'; END IF;
  IF NEW.status <> 'draft' OR NEW.invoice_number IS DISTINCT FROM OLD.invoice_number
     OR NEW.amount IS DISTINCT FROM OLD.amount OR NEW.issued_at IS DISTINCT FROM OLD.issued_at THEN
    RAISE EXCEPTION 'USE_ISSUE_INVOICE';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS lock_issued_invoice ON public.invoices;
CREATE TRIGGER lock_issued_invoice BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.lock_issued_invoice();

CREATE OR REPLACE FUNCTION public.lock_invoice_lines()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv_id UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
BEGIN
  IF (SELECT status FROM public.invoices WHERE id = inv_id) <> 'draft'
     OR (TG_OP = 'UPDATE' AND (SELECT status FROM public.invoices WHERE id = OLD.invoice_id) <> 'draft') THEN
    RAISE EXCEPTION 'INVOICE_LOCKED';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS lock_invoice_lines ON public.invoice_lines;
CREATE TRIGGER lock_invoice_lines BEFORE INSERT OR UPDATE OR DELETE ON public.invoice_lines
  FOR EACH ROW EXECUTE FUNCTION public.lock_invoice_lines();

CREATE OR REPLACE FUNCTION public.recompute_invoice_total()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv_id UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
BEGIN
  PERFORM set_config('clinithetics.billing', 'on', true);
  UPDATE public.invoices
  SET amount = coalesce((SELECT sum(line_total) FROM public.invoice_lines WHERE invoice_id = inv_id), 0)
  WHERE id = inv_id AND status = 'draft';
  PERFORM set_config('clinithetics.billing', 'off', true);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS recompute_invoice_total ON public.invoice_lines;
CREATE TRIGGER recompute_invoice_total AFTER INSERT OR UPDATE OR DELETE ON public.invoice_lines
  FOR EACH ROW EXECUTE FUNCTION public.recompute_invoice_total();

-- Credit notes and payments only come from the functions; their rows don't change,
-- except that a payment can be voided once.
CREATE OR REPLACE FUNCTION public.lock_money_rows()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME = 'payments' AND TG_OP = 'UPDATE' AND OLD.voided_at IS NULL AND NEW.voided_at IS NOT NULL
     AND (to_jsonb(NEW) - ARRAY['voided_at', 'voided_by', 'void_reason', 'updated_at'])
       = (to_jsonb(OLD) - ARRAY['voided_at', 'voided_by', 'void_reason', 'updated_at']) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'MONEY_RECORDS_ARE_FINAL';
END $$;
DROP TRIGGER IF EXISTS lock_money_rows ON public.payments;
CREATE TRIGGER lock_money_rows BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.lock_money_rows();
DROP TRIGGER IF EXISTS lock_money_rows ON public.credit_notes;
CREATE TRIGGER lock_money_rows BEFORE UPDATE ON public.credit_notes FOR EACH ROW EXECUTE FUNCTION public.lock_money_rows();

-- 6. Row-level security ---------------------------------------------------------------

ALTER TABLE public.tariff_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashier_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tariff_items, public.invoice_counters, public.invoice_lines, public.credit_notes,
  public.cashier_sessions, public.payments FROM PUBLIC, anon, authenticated;

-- Price list: billing staff read; owners, managers and billers maintain it.
GRANT SELECT, INSERT ON public.tariff_items TO authenticated;
GRANT UPDATE (description, unit_price, active) ON public.tariff_items TO authenticated;
DROP POLICY IF EXISTS "Billing staff read the price list" ON public.tariff_items;
CREATE POLICY "Billing staff read the price list" ON public.tariff_items FOR SELECT
  USING (public.has_practice_role(practice_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]));
DROP POLICY IF EXISTS "Owners, managers and billers add prices" ON public.tariff_items;
CREATE POLICY "Owners, managers and billers add prices" ON public.tariff_items FOR INSERT
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['owner', 'manager', 'biller']::public.practice_role[]));
DROP POLICY IF EXISTS "Owners, managers and billers change prices" ON public.tariff_items;
CREATE POLICY "Owners, managers and billers change prices" ON public.tariff_items FOR UPDATE
  USING (public.has_practice_role(practice_id, ARRAY['owner', 'manager', 'biller']::public.practice_role[]))
  WITH CHECK (public.has_practice_role(practice_id, ARRAY['owner', 'manager', 'biller']::public.practice_role[]));

-- Invoices: created and issued through functions; a draft's own details can be edited.
REVOKE INSERT, UPDATE, DELETE ON public.invoices FROM authenticated;
GRANT UPDATE (provider_id, description, due_date, medical_aid_scheme, member_number) ON public.invoices TO authenticated;
DROP POLICY IF EXISTS "Billing staff write invoices" ON public.invoices;
DROP POLICY IF EXISTS "Billing staff update invoices" ON public.invoices;
DROP POLICY IF EXISTS "Billing staff read invoices" ON public.invoices;
CREATE POLICY "Billing staff read invoices" ON public.invoices FOR SELECT
  USING (public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]));
CREATE POLICY "Billing staff edit draft invoices" ON public.invoices FOR UPDATE
  USING (status = 'draft' AND public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]))
  WITH CHECK (status = 'draft' AND public.can_access_row(practice_id, site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]));
DROP POLICY IF EXISTS "Portal users read their own invoices" ON public.invoices;
CREATE POLICY "Portal users read their own invoices" ON public.invoices FOR SELECT
  USING (status <> 'draft' AND public.is_portal_patient(patient_id));

CREATE OR REPLACE FUNCTION public.can_bill_invoice(_invoice_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = _invoice_id
    AND public.can_access_row(i.practice_id, i.site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]))
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_lines TO authenticated;
DROP POLICY IF EXISTS "Billing staff read invoice lines" ON public.invoice_lines;
CREATE POLICY "Billing staff read invoice lines" ON public.invoice_lines FOR SELECT USING (public.can_bill_invoice(invoice_id));
DROP POLICY IF EXISTS "Portal users read lines of their invoices" ON public.invoice_lines;
CREATE POLICY "Portal users read lines of their invoices" ON public.invoice_lines FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_id AND i.status <> 'draft' AND public.is_portal_patient(i.patient_id)));
DROP POLICY IF EXISTS "Billing staff add invoice lines" ON public.invoice_lines;
CREATE POLICY "Billing staff add invoice lines" ON public.invoice_lines FOR INSERT WITH CHECK (public.can_bill_invoice(invoice_id));
DROP POLICY IF EXISTS "Billing staff change invoice lines" ON public.invoice_lines;
CREATE POLICY "Billing staff change invoice lines" ON public.invoice_lines FOR UPDATE
  USING (public.can_bill_invoice(invoice_id)) WITH CHECK (public.can_bill_invoice(invoice_id));
DROP POLICY IF EXISTS "Billing staff remove invoice lines" ON public.invoice_lines;
CREATE POLICY "Billing staff remove invoice lines" ON public.invoice_lines FOR DELETE USING (public.can_bill_invoice(invoice_id));

GRANT SELECT ON public.credit_notes, public.payments, public.cashier_sessions TO authenticated;
DROP POLICY IF EXISTS "Billing staff read credit notes" ON public.credit_notes;
CREATE POLICY "Billing staff read credit notes" ON public.credit_notes FOR SELECT USING (public.can_bill_invoice(invoice_id));
DROP POLICY IF EXISTS "Billing staff read payments" ON public.payments;
CREATE POLICY "Billing staff read payments" ON public.payments FOR SELECT USING (public.can_bill_invoice(invoice_id));
DROP POLICY IF EXISTS "Cashiers read their sessions; managers read all" ON public.cashier_sessions;
CREATE POLICY "Cashiers read their sessions; managers read all" ON public.cashier_sessions FOR SELECT
  USING ((opened_by = auth.uid() AND public.has_practice_role(practice_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]))
         OR public.has_practice_role(practice_id, ARRAY['owner', 'manager']::public.practice_role[]));

-- 7. Functions -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.next_billing_number(_practice_id UUID, _kind TEXT)
RETURNS TEXT LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE n INTEGER;
BEGIN
  INSERT INTO public.invoice_counters (practice_id) VALUES (_practice_id) ON CONFLICT (practice_id) DO NOTHING;
  -- The row lock makes numbers sequential across concurrent transactions.
  IF _kind = 'invoice' THEN
    UPDATE public.invoice_counters SET last_invoice = last_invoice + 1 WHERE practice_id = _practice_id RETURNING last_invoice INTO n;
    RETURN 'INV-' || lpad(n::text, 6, '0');
  ELSIF _kind = 'credit' THEN
    UPDATE public.invoice_counters SET last_credit_note = last_credit_note + 1 WHERE practice_id = _practice_id RETURNING last_credit_note INTO n;
    RETURN 'CN-' || lpad(n::text, 6, '0');
  ELSE
    UPDATE public.invoice_counters SET last_receipt = last_receipt + 1 WHERE practice_id = _practice_id RETURNING last_receipt INTO n;
    RETURN 'RC-' || lpad(n::text, 6, '0');
  END IF;
END $$;

-- Start existing practices after their highest legacy INV-number, if any.
INSERT INTO public.invoice_counters (practice_id, last_invoice)
SELECT practice_id, coalesce(max(substring(invoice_number FROM '^INV-(\d{1,9})$')::int), 0)
FROM public.invoices GROUP BY practice_id
ON CONFLICT (practice_id) DO UPDATE SET last_invoice = greatest(public.invoice_counters.last_invoice, EXCLUDED.last_invoice);

CREATE OR REPLACE FUNCTION public.create_invoice(_patient_id UUID, _site_id UUID, _encounter_id UUID DEFAULT NULL,
                                                 _idempotency_key TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE pat public.patients; enc public.encounters; existing UUID; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO pat FROM public.patients WHERE id = _patient_id AND status = 'active';
  IF pat.id IS NULL OR NOT public.can_access_row(pat.practice_id, _site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF _idempotency_key IS NOT NULL THEN
    SELECT id INTO existing FROM public.invoices WHERE practice_id = pat.practice_id AND idempotency_key = _idempotency_key;
    IF existing IS NOT NULL THEN RETURN existing; END IF;
  END IF;
  IF _encounter_id IS NOT NULL THEN
    SELECT * INTO enc FROM public.encounters WHERE id = _encounter_id;
    IF enc.id IS NULL OR enc.patient_id <> pat.id THEN RAISE EXCEPTION 'INVALID_ENCOUNTER'; END IF;
  END IF;
  INSERT INTO public.invoices (practice_id, site_id, patient_id, provider_id, encounter_id, appointment_id, status, amount,
                               created_by, idempotency_key)
  VALUES (pat.practice_id, _site_id, pat.id, enc.provider_id, enc.id, enc.appointment_id, 'draft', 0, auth.uid(), _idempotency_key)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- Bill a visit: reuse the visit's invoice if there is one, else create it.
CREATE OR REPLACE FUNCTION public.invoice_for_appointment(_appointment_id UUID)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE appt public.appointments; existing UUID; enc UUID; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO appt FROM public.appointments WHERE id = _appointment_id;
  IF appt.id IS NULL OR NOT public.can_access_row(appt.practice_id, appt.site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('invoice-for-appointment:' || appt.id::text, 0));
  SELECT id INTO existing FROM public.invoices WHERE appointment_id = appt.id AND status <> 'cancelled' ORDER BY created_at LIMIT 1;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  SELECT id INTO enc FROM public.encounters WHERE appointment_id = appt.id;
  INSERT INTO public.invoices (practice_id, site_id, patient_id, provider_id, encounter_id, appointment_id, status, amount, created_by)
  VALUES (appt.practice_id, appt.site_id, appt.patient_id, appt.provider_id, enc, appt.id, 'draft', 0, auth.uid())
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.issue_invoice(_invoice_id UUID)
RETURNS TEXT LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv public.invoices; num TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id FOR UPDATE;
  IF inv.id IS NULL OR NOT public.can_bill_invoice(_invoice_id) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF inv.status <> 'draft' THEN RETURN inv.invoice_number; END IF;  -- issuing twice is harmless
  IF NOT EXISTS (SELECT 1 FROM public.invoice_lines WHERE invoice_id = _invoice_id) THEN RAISE EXCEPTION 'INVOICE_EMPTY'; END IF;
  num := public.next_billing_number(inv.practice_id, 'invoice');
  PERFORM set_config('clinithetics.billing', 'on', true);
  UPDATE public.invoices SET status = 'issued', invoice_number = num, issued_at = now(), issued_by = auth.uid()
  WHERE id = _invoice_id;
  PERFORM set_config('clinithetics.billing', 'off', true);
  PERFORM public.refresh_invoice_status(_invoice_id);  -- a zero-value invoice is settled at once
  PERFORM public.write_audit_event(inv.practice_id, 'invoices.issued', 'invoices', _invoice_id,
    jsonb_build_object('invoice_number', num, 'amount', inv.amount));
  RETURN num;
END $$;

CREATE OR REPLACE FUNCTION public.record_payment(_invoice_id UUID, _amount NUMERIC, _method TEXT,
                                                 _reference TEXT DEFAULT NULL, _idempotency_key TEXT DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv public.invoices; existing UUID; session_id UUID; balance NUMERIC; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id FOR UPDATE;
  IF inv.id IS NULL OR NOT public.can_bill_invoice(_invoice_id) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF _idempotency_key IS NOT NULL THEN
    SELECT id INTO existing FROM public.payments WHERE practice_id = inv.practice_id AND idempotency_key = _idempotency_key;
    IF existing IS NOT NULL THEN RETURN existing; END IF;
  END IF;
  IF inv.status NOT IN ('issued', 'part_paid') THEN RAISE EXCEPTION 'INVOICE_NOT_PAYABLE'; END IF;
  IF _method NOT IN ('cash', 'card', 'eft', 'medical_aid') THEN RAISE EXCEPTION 'INVALID_METHOD'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount <> round(_amount, 2) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  balance := public.invoice_balance(_invoice_id);
  IF _amount > balance THEN RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE'; END IF;
  SELECT id INTO session_id FROM public.cashier_sessions
  WHERE practice_id = inv.practice_id AND site_id IS NOT DISTINCT FROM coalesce(inv.site_id, site_id)
    AND opened_by = auth.uid() AND closed_at IS NULL
  ORDER BY opened_at DESC LIMIT 1;
  IF _method = 'cash' AND session_id IS NULL THEN RAISE EXCEPTION 'CASHIER_SESSION_REQUIRED'; END IF;
  INSERT INTO public.payments (practice_id, invoice_id, cashier_session_id, method, amount, reference, receipt_number,
                               received_by, idempotency_key)
  VALUES (inv.practice_id, inv.id, session_id, _method, _amount, nullif(btrim(coalesce(_reference, '')), ''),
          public.next_billing_number(inv.practice_id, 'receipt'), auth.uid(), _idempotency_key)
  RETURNING id INTO new_id;
  PERFORM public.refresh_invoice_status(_invoice_id);
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.void_payment(_payment_id UUID, _reason TEXT)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE pay public.payments;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO pay FROM public.payments WHERE id = _payment_id FOR UPDATE;
  IF pay.id IS NULL OR NOT public.has_practice_role(pay.practice_id, ARRAY['owner', 'manager']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF pay.voided_at IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_VOIDED'; END IF;
  IF length(btrim(coalesce(_reason, ''))) < 3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  IF EXISTS (SELECT 1 FROM public.cashier_sessions WHERE id = pay.cashier_session_id AND closed_at IS NOT NULL) AND pay.method = 'cash' THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;
  UPDATE public.payments SET voided_at = now(), voided_by = auth.uid(), void_reason = btrim(_reason) WHERE id = _payment_id;
  PERFORM public.refresh_invoice_status(pay.invoice_id);
  PERFORM public.write_audit_event(pay.practice_id, 'payments.voided', 'payments', _payment_id,
    jsonb_build_object('invoice_id', pay.invoice_id, 'amount', pay.amount, 'reason', btrim(_reason)));
END $$;

-- Credit part or all of the open balance. Owners and managers only.
CREATE OR REPLACE FUNCTION public.credit_invoice(_invoice_id UUID, _amount NUMERIC, _reason TEXT)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv public.invoices; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id FOR UPDATE;
  IF inv.id IS NULL OR NOT public.can_access_row(inv.practice_id, inv.site_id, ARRAY['owner', 'manager']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF inv.status NOT IN ('issued', 'part_paid') THEN RAISE EXCEPTION 'INVOICE_NOT_PAYABLE'; END IF;
  IF length(btrim(coalesce(_reason, ''))) < 3 THEN RAISE EXCEPTION 'REASON_REQUIRED'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount <> round(_amount, 2) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  IF _amount > public.invoice_balance(_invoice_id) THEN RAISE EXCEPTION 'AMOUNT_EXCEEDS_BALANCE'; END IF;
  INSERT INTO public.credit_notes (practice_id, invoice_id, credit_number, amount, reason, created_by)
  VALUES (inv.practice_id, inv.id, public.next_billing_number(inv.practice_id, 'credit'), _amount, btrim(_reason), auth.uid())
  RETURNING id INTO new_id;
  PERFORM public.refresh_invoice_status(_invoice_id);
  IF (SELECT status FROM public.invoices WHERE id = _invoice_id) = 'cancelled' THEN
    PERFORM set_config('clinithetics.billing', 'on', true);
    UPDATE public.invoices SET cancelled_reason = btrim(_reason) WHERE id = _invoice_id;
    PERFORM set_config('clinithetics.billing', 'off', true);
  END IF;
  PERFORM public.write_audit_event(inv.practice_id, 'invoices.credited', 'invoices', _invoice_id,
    jsonb_build_object('credit_note_id', new_id, 'amount', _amount, 'reason', btrim(_reason)));
  RETURN new_id;
END $$;

-- A draft that isn't needed is cancelled (never deleted) and keeps no number.
CREATE OR REPLACE FUNCTION public.discard_draft_invoice(_invoice_id UUID)
RETURNS VOID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE inv public.invoices;
BEGIN
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice_id FOR UPDATE;
  IF inv.id IS NULL OR NOT public.can_bill_invoice(_invoice_id) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF inv.status <> 'draft' THEN RAISE EXCEPTION 'INVOICE_LOCKED'; END IF;
  PERFORM set_config('clinithetics.billing', 'on', true);
  UPDATE public.invoices SET status = 'cancelled', cancelled_reason = 'Draft discarded' WHERE id = _invoice_id;
  PERFORM set_config('clinithetics.billing', 'off', true);
END $$;

CREATE OR REPLACE FUNCTION public.open_cashier_session(_site_id UUID, _opening_float NUMERIC DEFAULT 0)
RETURNS UUID LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE practice UUID; existing UUID; new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT practice_id INTO practice FROM public.sites WHERE id = _site_id AND active;
  IF practice IS NULL OR NOT public.can_access_row(practice, _site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[]) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  SELECT id INTO existing FROM public.cashier_sessions WHERE site_id = _site_id AND opened_by = auth.uid() AND closed_at IS NULL;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  IF _opening_float IS NULL OR _opening_float < 0 OR _opening_float <> round(_opening_float, 2) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  INSERT INTO public.cashier_sessions (practice_id, site_id, opened_by, opening_float)
  VALUES (practice, _site_id, auth.uid(), _opening_float) RETURNING id INTO new_id;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.close_cashier_session(_session_id UUID, _counted_cash NUMERIC, _notes TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.cashier_sessions; expected NUMERIC;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  SELECT * INTO s FROM public.cashier_sessions WHERE id = _session_id FOR UPDATE;
  IF s.id IS NULL OR NOT (s.opened_by = auth.uid() OR public.has_practice_role(s.practice_id, ARRAY['owner', 'manager']::public.practice_role[])) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF s.closed_at IS NOT NULL THEN RAISE EXCEPTION 'SESSION_CLOSED'; END IF;
  IF _counted_cash IS NULL OR _counted_cash < 0 OR _counted_cash <> round(_counted_cash, 2) THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  expected := s.opening_float + coalesce((SELECT sum(amount) FROM public.payments
    WHERE cashier_session_id = s.id AND method = 'cash' AND voided_at IS NULL), 0);
  UPDATE public.cashier_sessions SET closed_at = now(), closed_by = auth.uid(), expected_cash = expected,
    counted_cash = _counted_cash, variance = _counted_cash - expected, notes = nullif(btrim(coalesce(_notes, '')), '')
  WHERE id = s.id;
  PERFORM public.write_audit_event(s.practice_id, 'cashier_sessions.closed', 'cashier_sessions', s.id,
    jsonb_build_object('expected_cash', expected, 'counted_cash', _counted_cash, 'variance', _counted_cash - expected));
  RETURN jsonb_build_object('expected_cash', expected, 'counted_cash', _counted_cash, 'variance', _counted_cash - expected);
END $$;

-- Sessions are changed only by the two functions above.
CREATE OR REPLACE FUNCTION public.cashier_session_summary(_session_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.cashier_sessions;
BEGIN
  SELECT * INTO s FROM public.cashier_sessions WHERE id = _session_id;
  IF s.id IS NULL OR NOT (s.opened_by = auth.uid() OR public.has_practice_role(s.practice_id, ARRAY['owner', 'manager']::public.practice_role[])) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  RETURN jsonb_build_object(
    'opening_float', s.opening_float,
    'by_method', coalesce((SELECT jsonb_object_agg(method, total) FROM (
        SELECT method, sum(amount) AS total FROM public.payments
        WHERE cashier_session_id = s.id AND voided_at IS NULL GROUP BY method) m), '{}'::jsonb),
    'payments', (SELECT count(*) FROM public.payments WHERE cashier_session_id = s.id AND voided_at IS NULL),
    'expected_cash', s.opening_float + coalesce((SELECT sum(amount) FROM public.payments
        WHERE cashier_session_id = s.id AND method = 'cash' AND voided_at IS NULL), 0));
END $$;

-- The day's figures for owners and managers (in the practice's time zone).
CREATE OR REPLACE FUNCTION public.cashier_daily_summary(_practice_id UUID, _date DATE, _site_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE tz TEXT; day_from TIMESTAMPTZ; day_to TIMESTAMPTZ;
BEGIN
  IF NOT public.has_practice_role(_practice_id, ARRAY['owner', 'manager']::public.practice_role[]) THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  SELECT timezone INTO tz FROM public.practices WHERE id = _practice_id;
  day_from := (_date::timestamp) AT TIME ZONE tz;
  day_to := ((_date + 1)::timestamp) AT TIME ZONE tz;
  RETURN jsonb_build_object(
    'date', _date,
    'invoices_issued', (SELECT count(*) FROM public.invoices WHERE practice_id = _practice_id AND issued_at >= day_from AND issued_at < day_to
                          AND (_site_id IS NULL OR site_id = _site_id)),
    'invoiced_total', coalesce((SELECT sum(amount) FROM public.invoices WHERE practice_id = _practice_id AND issued_at >= day_from AND issued_at < day_to
                          AND (_site_id IS NULL OR site_id = _site_id)), 0),
    'credited_total', coalesce((SELECT sum(c.amount) FROM public.credit_notes c JOIN public.invoices i ON i.id = c.invoice_id
                          WHERE c.practice_id = _practice_id AND c.created_at >= day_from AND c.created_at < day_to
                          AND (_site_id IS NULL OR i.site_id = _site_id)), 0),
    'payments_by_method', coalesce((SELECT jsonb_object_agg(method, total) FROM (
        SELECT p.method, sum(p.amount) AS total FROM public.payments p JOIN public.invoices i ON i.id = p.invoice_id
        WHERE p.practice_id = _practice_id AND p.received_at >= day_from AND p.received_at < day_to AND p.voided_at IS NULL
          AND (_site_id IS NULL OR i.site_id = _site_id)
        GROUP BY p.method) m), '{}'::jsonb),
    'voided_payments', (SELECT count(*) FROM public.payments p WHERE p.practice_id = _practice_id AND p.voided_at >= day_from AND p.voided_at < day_to),
    'sessions', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'site_id', s.site_id, 'opened_at', s.opened_at, 'closed_at', s.closed_at,
                          'opening_float', s.opening_float, 'expected_cash', s.expected_cash, 'counted_cash', s.counted_cash, 'variance', s.variance,
                          'cashier', coalesce(nullif(btrim(coalesce(pr.first_name, '') || ' ' || coalesce(pr.last_name, '')), ''), pr.email))
                          ORDER BY s.opened_at)
        FROM public.cashier_sessions s LEFT JOIN public.profiles pr ON pr.user_id = s.opened_by
        WHERE s.practice_id = _practice_id AND (_site_id IS NULL OR s.site_id = _site_id)
          AND s.opened_at < day_to AND (s.closed_at IS NULL OR s.closed_at >= day_from)), '[]'::jsonb));
END $$;

-- Invoice list for staff, with patient names and balances.
CREATE OR REPLACE FUNCTION public.practice_invoices(_practice_id UUID, _status TEXT DEFAULT NULL, _patient_id UUID DEFAULT NULL,
                                                    _limit INTEGER DEFAULT 100)
RETURNS TABLE (id UUID, invoice_number TEXT, status TEXT, patient_id UUID, patient_name TEXT, site_id UUID,
               amount NUMERIC, balance NUMERIC, currency public.currency_code, created_at TIMESTAMPTZ, issued_at TIMESTAMPTZ,
               medical_aid_scheme TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT i.id, i.invoice_number, i.status, i.patient_id, p.first_name || ' ' || p.last_name, i.site_id,
         i.amount, public.invoice_balance(i.id), i.currency, i.created_at, i.issued_at, i.medical_aid_scheme
  FROM public.invoices i JOIN public.patients p ON p.id = i.patient_id
  WHERE i.practice_id = _practice_id
    AND public.can_access_row(i.practice_id, i.site_id, ARRAY['owner', 'manager', 'biller', 'receptionist']::public.practice_role[])
    AND (_patient_id IS NULL OR i.patient_id = _patient_id)
    AND (_status IS NULL OR (_status = 'unpaid' AND i.status IN ('issued', 'part_paid')) OR i.status = _status)
    AND NOT (i.status = 'cancelled' AND i.invoice_number IS NULL AND _status IS DISTINCT FROM 'cancelled')
  ORDER BY (i.status = 'draft') DESC, i.created_at DESC
  LIMIT least(greatest(coalesce(_limit, 100), 1), 500)
$$;

-- Everything a printed invoice or receipt needs.
CREATE OR REPLACE FUNCTION public.invoice_print_details(_invoice_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE result JSONB;
BEGIN
  IF NOT (public.can_bill_invoice(_invoice_id)
          OR EXISTS (SELECT 1 FROM public.invoices WHERE id = _invoice_id AND status <> 'draft' AND public.is_portal_patient(patient_id))) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  SELECT jsonb_build_object(
    'invoice_number', i.invoice_number, 'status', i.status, 'issued_at', i.issued_at, 'created_at', i.created_at,
    'amount', i.amount, 'balance', public.invoice_balance(i.id), 'currency', i.currency,
    'medical_aid_scheme', i.medical_aid_scheme, 'member_number', i.member_number, 'description', i.description,
    'practice_name', pr.name, 'practice_legal_name', pr.legal_name, 'practice_registration_no', pr.registration_no,
    'country', pr.country, 'timezone', pr.timezone,
    'site_name', s.name, 'site_address', s.address, 'site_phone', s.phone_e164,
    'provider_name', pv.display_name,
    'patient_name', p.first_name || ' ' || p.last_name, 'patient_id_type', p.id_type, 'patient_id_number', p.id_number,
    'patient_address', p.address,
    'lines', coalesce((SELECT jsonb_agg(jsonb_build_object('code', l.code, 'description', l.description, 'icd10_code', l.icd10_code,
               'quantity', l.quantity, 'unit_price', l.unit_price, 'line_total', l.line_total) ORDER BY l.created_at)
               FROM public.invoice_lines l WHERE l.invoice_id = i.id), '[]'::jsonb),
    'payments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', y.id, 'receipt_number', y.receipt_number, 'method', y.method,
               'amount', y.amount, 'reference', y.reference, 'received_at', y.received_at, 'voided', y.voided_at IS NOT NULL)
               ORDER BY y.received_at) FROM public.payments y WHERE y.invoice_id = i.id), '[]'::jsonb),
    'credit_notes', coalesce((SELECT jsonb_agg(jsonb_build_object('credit_number', c.credit_number, 'amount', c.amount,
               'reason', c.reason, 'created_at', c.created_at) ORDER BY c.created_at)
               FROM public.credit_notes c WHERE c.invoice_id = i.id), '[]'::jsonb)
  ) INTO result
  FROM public.invoices i
  JOIN public.practices pr ON pr.id = i.practice_id
  JOIN public.patients p ON p.id = i.patient_id
  LEFT JOIN public.sites s ON s.id = i.site_id
  LEFT JOIN public.providers pv ON pv.id = i.provider_id
  WHERE i.id = _invoice_id;
  RETURN result;
END $$;

-- The portal's invoices: issued ones only, with balance and practice details.
CREATE OR REPLACE FUNCTION public.my_invoices()
RETURNS TABLE (id UUID, invoice_number TEXT, status TEXT, amount NUMERIC, balance NUMERIC, currency public.currency_code,
               issued_at TIMESTAMPTZ, practice_name TEXT, timezone TEXT, provider_name TEXT, description TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT i.id, i.invoice_number, i.status, i.amount, public.invoice_balance(i.id), i.currency,
         coalesce(i.issued_at, i.created_at), pr.name, pr.timezone, pv.display_name, i.description
  FROM public.invoices i
  JOIN public.practices pr ON pr.id = i.practice_id
  LEFT JOIN public.providers pv ON pv.id = i.provider_id
  WHERE auth.uid() IS NOT NULL AND i.status <> 'draft' AND public.is_portal_patient(i.patient_id)
    AND NOT (i.status = 'cancelled' AND i.invoice_number IS NULL)
  ORDER BY coalesce(i.issued_at, i.created_at) DESC
$$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.invoice_balance(uuid)',
    'public.can_bill_invoice(uuid)',
    'public.create_invoice(uuid, uuid, uuid, text)',
    'public.invoice_for_appointment(uuid)',
    'public.issue_invoice(uuid)',
    'public.record_payment(uuid, numeric, text, text, text)',
    'public.void_payment(uuid, text)',
    'public.credit_invoice(uuid, numeric, text)',
    'public.discard_draft_invoice(uuid)',
    'public.open_cashier_session(uuid, numeric)',
    'public.close_cashier_session(uuid, numeric, text)',
    'public.cashier_session_summary(uuid)',
    'public.cashier_daily_summary(uuid, date, uuid)',
    'public.practice_invoices(uuid, text, uuid, integer)',
    'public.invoice_print_details(uuid)',
    'public.my_invoices()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.next_billing_number(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_invoice_status(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_same_practice_billing() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_issued_invoice() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_invoice_lines() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recompute_invoice_total() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lock_money_rows() FROM PUBLIC, anon, authenticated;

-- The portal's provider names come only from records the patient can already
-- see: never from a draft invoice or a prescription in an unsigned consultation.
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
      AND (rx.encounter_id IS NULL OR public.encounter_is_signed(rx.encounter_id))
  ) OR EXISTS (
    SELECT 1 FROM public.appointments AS a
    WHERE a.provider_id = p.id AND public.is_portal_patient(a.patient_id)
  ) OR EXISTS (
    SELECT 1 FROM public.invoices AS i
    WHERE i.provider_id = p.id AND i.status <> 'draft' AND public.is_portal_patient(i.patient_id)
  )
$$;
REVOKE ALL ON FUNCTION public.my_portal_provider_details() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_portal_provider_details() TO authenticated;
