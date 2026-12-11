import { useCallback, useEffect, useMemo, useState } from "react";
import { FileSignature, Loader2, Lock, Plus, Printer, Search, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePractice } from "@/hooks/usePractice";
import { formatDateTime, formatTime } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import {
  VITAL_FIELDS,
  parseVitals,
  summariseVitals,
  type Diagnosis,
  type DiagnosisSummary,
  type Encounter,
  type EncounterNote,
  type Prescription,
  type PrintDetails,
  type Vitals,
  type VitalsInput,
} from "@/lib/encounters";
import { AllergiesPanel, AllergyBanner, usePatientAllergies } from "./AllergiesPanel";
import DocumentsPanel from "./DocumentsPanel";
import { PrescriptionPrint, ReferralPrint, usePrintSheet } from "./PrintSheet";

interface Props {
  encounterId: string | null;
  onOpenChange: (open: boolean) => void;
  /** Called after the encounter is signed or amended, so lists can refresh. */
  onChanged?: () => void;
}

const Section = ({ id, title, children, action }: { id: string; title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <section aria-labelledby={id} className="space-y-2 rounded-lg border border-border p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id={id} className="font-semibold">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

/** One consultation: vitals, notes, diagnoses, plan, prescriptions, documents; sign, amend, print. */
const EncounterWorkspace = ({ encounterId, onOpenChange, onChanged }: Props) => {
  const { user } = useAuth();
  const { current, hasRole } = usePractice();
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [details, setDetails] = useState<PrintDetails | null>(null);
  const [vitals, setVitals] = useState<Vitals[]>([]);
  const [diagnoses, setDiagnoses] = useState<(Diagnosis & { description: string })[]>([]);
  const [notes, setNotes] = useState<EncounterNote[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmSign, setConfirmSign] = useState(false);
  const [signing, setSigning] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const { print, sheet } = usePrintSheet();
  const { allergies, loading: allergiesLoading, reload: reloadAllergies } = usePatientAllergies(encounter?.patient_id);

  const timezone = details?.timezone ?? current?.timezone ?? "Africa/Gaborone";
  const isOpen = encounter?.status === "open";
  const isOwnClinician = !!encounter && !!current?.provider_id && current.provider_id === encounter.provider_id && hasRole("clinician");
  const canEditClinical = isOpen && isOwnClinician;
  const canRecordVitals = isOpen && hasRole("clinician", "nurse");
  const canAmend = !isOpen && !!current?.provider_id && hasRole("clinician");

  const load = useCallback(async () => {
    if (!encounterId) return;
    setLoading(true);
    const [e, d, v, dx, n, rx] = await Promise.all([
      supabase.from("encounters").select("*").eq("id", encounterId).maybeSingle(),
      supabase.rpc("encounter_print_details", { _encounter_id: encounterId }),
      supabase.from("encounter_vitals").select("*").eq("encounter_id", encounterId).order("recorded_at"),
      supabase.from("encounter_diagnoses").select("*").eq("encounter_id", encounterId).order("is_primary", { ascending: false }).order("created_at"),
      supabase.from("encounter_notes").select("*").eq("encounter_id", encounterId).order("created_at"),
      supabase.from("prescriptions").select("*").eq("encounter_id", encounterId).order("created_at"),
    ]);
    const codes = (dx.data ?? []).map((x) => x.code);
    const descriptions = codes.length
      ? (await supabase.from("icd10_codes").select("code, description").in("code", codes)).data ?? []
      : [];
    setEncounter(e.data ?? null);
    setDetails((d.data as unknown as PrintDetails) ?? null);
    setVitals(v.data ?? []);
    setDiagnoses((dx.data ?? []).map((x) => ({ ...x, description: descriptions.find((c) => c.code === x.code)?.description ?? "" })));
    setNotes(n.data ?? []);
    setPrescriptions(rx.data ?? []);
    setLoading(false);
  }, [encounterId]);

  useEffect(() => {
    setEncounter(null);
    setDetails(null);
    void load();
  }, [load]);

  const fail = (error: { message?: string } | null, fallback: string) => toast.error(practiceErrorMessage(error, fallback));

  const sign = async () => {
    if (!encounter) return;
    setSigning(true);
    const { error } = await supabase.rpc("sign_encounter", { _encounter_id: encounter.id });
    setSigning(false);
    setConfirmSign(false);
    if (error) return fail(error, "Couldn't sign the consultation.");
    toast.success("Consultation signed.");
    await load();
    onChanged?.();
  };

  const diagnosisSummaries: DiagnosisSummary[] = diagnoses.map((d) => ({ code: d.code, description: d.description, is_primary: d.is_primary }));
  const activePrescriptions = prescriptions.filter((rx) => rx.status === "active");

  return (
    <Dialog open={!!encounterId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95vh] w-[calc(100vw-1rem)] max-w-4xl overflow-y-auto p-4 sm:p-6">
        {loading && !encounter ? (
          <div className="flex justify-center py-16" aria-busy="true"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : !encounter || !details ? (
          <>
            <DialogHeader><DialogTitle>Consultation</DialogTitle><DialogDescription>This consultation isn't available.</DialogDescription></DialogHeader>
          </>
        ) : (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
                {details.patient_name}
                {isOpen ? <Badge variant="secondary">Open</Badge> : <Badge className="gap-1"><Lock className="h-3 w-3" />Signed</Badge>}
              </DialogTitle>
              <DialogDescription>
                {details.provider_name} · {details.site_name} · started {formatDateTime(encounter.opened_at, timezone)}
                {encounter.signed_at && ` · signed ${formatDateTime(encounter.signed_at, timezone)}`}
              </DialogDescription>
            </DialogHeader>

            <AllergyBanner allergies={allergies} loading={allergiesLoading} />

            {encounter.reason && <p className="text-sm"><span className="font-medium">Reason for visit:</span> {encounter.reason}</p>}

            <Section id="enc-vitals" title="Vitals">
              <VitalsSection
                encounter={encounter}
                vitals={vitals}
                canRecord={canRecordVitals}
                timezone={timezone}
                onChanged={load}
              />
            </Section>

            <Section id="enc-allergies" title="Allergies">
              <AllergiesPanel
                practiceId={encounter.practice_id}
                patientId={encounter.patient_id}
                allergies={allergies}
                canEdit={hasRole("clinician", "nurse")}
                onChanged={() => void reloadAllergies()}
              />
            </Section>

            <Section id="enc-notes" title="Clinical notes">
              <NotesSection
                encounter={encounter}
                notes={notes}
                canEdit={canEditClinical}
                canAmend={canAmend}
                userId={user?.id}
                timezone={timezone}
                onChanged={async () => {
                  await load();
                  if (!isOpen) onChanged?.();
                }}
              />
            </Section>

            <Section id="enc-diagnoses" title="Diagnoses (ICD-10)">
              <DiagnosesSection encounter={encounter} diagnoses={diagnoses} canEdit={canEditClinical} userId={user?.id} onChanged={load} />
            </Section>

            <Section id="enc-plan" title="Treatment plan">
              <PlanSection encounter={encounter} canEdit={canEditClinical} onSaved={load} />
            </Section>

            <Section
              id="enc-rx"
              title="Prescriptions"
              action={activePrescriptions.length > 0 && (
                <Button size="sm" variant="outline" onClick={() => print(<PrescriptionPrint details={details} prescriptions={activePrescriptions} allergies={allergies} />)}>
                  <Printer className="mr-1 h-4 w-4" />Print prescription
                </Button>
              )}
            >
              <PrescriptionsSection
                encounter={encounter}
                prescriptions={prescriptions}
                canAdd={canEditClinical}
                canCancel={isOwnClinician}
                onChanged={load}
              />
            </Section>

            <Section id="enc-docs" title="Documents">
              <DocumentsPanel
                practiceId={encounter.practice_id}
                patientId={encounter.patient_id}
                encounterId={encounter.id}
                canUpload={isOpen && hasRole("clinician", "nurse")}
                timezone={timezone}
              />
            </Section>

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
              <Button variant="outline" onClick={() => setReferralOpen(true)} disabled={!current?.provider_id || !hasRole("clinician")}>
                <Printer className="mr-1 h-4 w-4" />Referral letter
              </Button>
              {canEditClinical && (
                <Button onClick={() => setConfirmSign(true)}>
                  <FileSignature className="mr-1 h-4 w-4" />Sign consultation
                </Button>
              )}
            </div>
          </div>
        )}

        <AlertDialog open={confirmSign} onOpenChange={setConfirmSign}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sign this consultation?</AlertDialogTitle>
              <AlertDialogDescription>
                After signing, notes, vitals, diagnoses and prescriptions can no longer be changed. Corrections are added as dated
                amendments, and the original stays in the record.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={signing}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={(e) => { e.preventDefault(); void sign(); }} disabled={signing}>
                {signing && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Sign
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {details && (
          <ReferralDialog
            open={referralOpen}
            onOpenChange={setReferralOpen}
            defaultBody={[
              `Thank you for seeing ${details.patient_name}.`,
              encounter?.reason ? `Reason for visit: ${encounter.reason}.` : "",
              encounter?.treatment_plan ? `Plan so far: ${encounter.treatment_plan}` : "",
            ].filter(Boolean).join("\n\n")}
            onPrint={(to, body) => {
              setReferralOpen(false);
              print(<ReferralPrint details={details} to={to} body={body} diagnoses={diagnosisSummaries} prescriptions={prescriptions} allergies={allergies} />);
            }}
          />
        )}
        {sheet}
      </DialogContent>
    </Dialog>
  );
};

// Vitals ----------------------------------------------------------------------------------

const VitalsSection = ({
  encounter,
  vitals,
  canRecord,
  timezone,
  onChanged,
}: {
  encounter: Encounter;
  vitals: Vitals[];
  canRecord: boolean;
  timezone: string;
  onChanged: () => void;
}) => {
  const { user } = useAuth();
  const [form, setForm] = useState<VitalsInput>({});
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  const save = async () => {
    if (!user) return;
    const parsed = parseVitals(form);
    if ("error" in parsed) {
      toast.error(parsed.error);
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("encounter_vitals").insert({
      practice_id: encounter.practice_id,
      encounter_id: encounter.id,
      recorded_by: user.id,
      ...parsed.values,
    });
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't save the vitals."));
      return;
    }
    setForm({});
    setAdding(false);
    toast.success("Vitals saved.");
    onChanged();
  };

  return (
    <div className="space-y-2">
      {vitals.length === 0 ? (
        <p className="text-sm text-muted-foreground">No vitals recorded.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {vitals.map((v) => (
            <li key={v.id} className="rounded-md bg-muted/40 px-2 py-1">
              <span className="text-muted-foreground">{formatTime(v.recorded_at, timezone)}</span> · {summariseVitals(v)}
            </li>
          ))}
        </ul>
      )}
      {canRecord && !adding && (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />Record vitals</Button>
      )}
      {canRecord && adding && (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {VITAL_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1">
                <Label htmlFor={`vital-${field.key}`} className="text-xs">{field.label} ({field.unit})</Label>
                <Input
                  id={`vital-${field.key}`}
                  inputMode="decimal"
                  value={form[field.key] ?? ""}
                  onChange={(e) => setForm((previous) => ({ ...previous, [field.key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void save()} disabled={saving}>{saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save vitals</Button>
            <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setForm({}); }}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
};

// Notes and amendments ----------------------------------------------------------------------

const NotesSection = ({
  encounter,
  notes,
  canEdit,
  canAmend,
  userId,
  timezone,
  onChanged,
}: {
  encounter: Encounter;
  notes: EncounterNote[];
  canEdit: boolean;
  canAmend: boolean;
  userId: string | undefined;
  timezone: string;
  onChanged: () => Promise<void> | void;
}) => {
  const draft = useMemo(() => notes.find((n) => n.kind === "note" && !n.signed_at && n.author_id === userId), [notes, userId]);
  const [text, setText] = useState(draft?.body ?? "");
  const [amendment, setAmendment] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setText(draft?.body ?? "");
  }, [draft?.id, draft?.body]);

  const saveDraft = async () => {
    if (!userId || text.trim().length === 0) return;
    setSaving(true);
    const { error } = draft
      ? await supabase.from("encounter_notes").update({ body: text.trim() }).eq("id", draft.id)
      : await supabase.from("encounter_notes").insert({ practice_id: encounter.practice_id, encounter_id: encounter.id, author_id: userId, body: text.trim() });
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't save the note."));
      return;
    }
    toast.success("Note saved.");
    await onChanged();
  };

  const addAmendment = async () => {
    setSaving(true);
    const { error } = await supabase.rpc("amend_encounter", { _encounter_id: encounter.id, _body: amendment.trim() });
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't add the amendment."));
      return;
    }
    setAmendment("");
    toast.success("Amendment added and signed.");
    await onChanged();
  };

  const readOnly = notes.filter((n) => n.id !== (canEdit ? draft?.id : undefined));

  return (
    <div className="space-y-3">
      {readOnly.length === 0 && !canEdit && <p className="text-sm text-muted-foreground">No notes.</p>}
      {readOnly.map((note) => (
        <article key={note.id} className={`rounded-lg border p-3 text-sm ${note.kind === "amendment" ? "border-amber-500/50 bg-amber-500/5" : "border-border"}`}>
          <p className="mb-1 text-xs text-muted-foreground">
            {note.kind === "amendment" ? "Amendment" : "Note"} · {formatDateTime(note.created_at, timezone)}
            {note.signed_at ? ` · signed ${formatDateTime(note.signed_at, timezone)}` : " · draft"}
          </p>
          <p className="whitespace-pre-wrap break-words">{note.body}</p>
        </article>
      ))}
      {canEdit && (
        <div className="space-y-2">
          <Label htmlFor="enc-note">Your note</Label>
          <Textarea
            id="enc-note"
            rows={6}
            maxLength={20000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="History, examination, assessment…"
          />
          <Button size="sm" onClick={() => void saveDraft()} disabled={saving || text.trim().length === 0 || text.trim() === draft?.body}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save note
          </Button>
        </div>
      )}
      {canAmend && (
        <div className="space-y-2 border-t border-border pt-3">
          <Label htmlFor="enc-amend">Add an amendment</Label>
          <Textarea id="enc-amend" rows={3} maxLength={20000} value={amendment} onChange={(e) => setAmendment(e.target.value)} placeholder="What changed and why" />
          <p className="text-xs text-muted-foreground">Amendments are signed by you when added and cannot be edited.</p>
          <Button size="sm" variant="outline" onClick={() => void addAmendment()} disabled={saving || amendment.trim().length < 3}>
            Add amendment
          </Button>
        </div>
      )}
    </div>
  );
};

// Diagnoses -------------------------------------------------------------------------------------

const DiagnosesSection = ({
  encounter,
  diagnoses,
  canEdit,
  userId,
  onChanged,
}: {
  encounter: Encounter;
  diagnoses: (Diagnosis & { description: string })[];
  canEdit: boolean;
  userId: string | undefined;
  onChanged: () => void;
}) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ code: string; description: string }[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!canEdit || query.trim().length < 2) {
      setResults([]);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      const { data } = await supabase.rpc("search_icd10", { _query: query.trim(), _limit: 15 });
      if (!active) return;
      setResults(data ?? []);
      setSearching(false);
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, canEdit]);

  const add = async (code: string) => {
    if (!userId) return;
    const { error } = await supabase.from("encounter_diagnoses").insert({
      practice_id: encounter.practice_id,
      encounter_id: encounter.id,
      code,
      is_primary: diagnoses.length === 0,
      created_by: userId,
    });
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't add the diagnosis."));
      return;
    }
    setQuery("");
    onChanged();
  };

  const makePrimary = async (diagnosis: Diagnosis) => {
    const currentPrimary = diagnoses.find((d) => d.is_primary);
    if (currentPrimary) {
      const { error } = await supabase.from("encounter_diagnoses").update({ is_primary: false }).eq("id", currentPrimary.id);
      if (error) return toast.error(practiceErrorMessage(error, "Couldn't change the primary diagnosis."));
    }
    const { error } = await supabase.from("encounter_diagnoses").update({ is_primary: true }).eq("id", diagnosis.id);
    if (error) toast.error(practiceErrorMessage(error, "Couldn't change the primary diagnosis."));
    onChanged();
  };

  const remove = async (diagnosis: Diagnosis) => {
    const { error } = await supabase.from("encounter_diagnoses").delete().eq("id", diagnosis.id);
    if (error) toast.error(practiceErrorMessage(error, "Couldn't remove the diagnosis."));
    onChanged();
  };

  return (
    <div className="space-y-2">
      {diagnoses.length === 0 ? (
        <p className="text-sm text-muted-foreground">No diagnoses.</p>
      ) : (
        <ul className="space-y-1">
          {diagnoses.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1 text-sm">
              <span className="min-w-0">
                <span className="font-mono font-medium">{d.code}</span> {d.description}
                {d.is_primary && <Badge variant="secondary" className="ml-2">Primary</Badge>}
              </span>
              {canEdit && (
                <span className="flex shrink-0">
                  {!d.is_primary && (
                    <Button size="icon" variant="ghost" aria-label={`Make ${d.code} primary`} onClick={() => void makePrimary(d)}><Star className="h-4 w-4" /></Button>
                  )}
                  <Button size="icon" variant="ghost" aria-label={`Remove ${d.code}`} onClick={() => void remove(d)}><Trash2 className="h-4 w-4" /></Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="space-y-1">
          <Label htmlFor="icd-search">Find a diagnosis</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input id="icd-search" className="pl-8 pr-8" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Code or words, e.g. J06 or respiratory" autoComplete="off" />
            {query && (
              <button type="button" className="absolute right-2 top-2.5 text-muted-foreground" aria-label="Clear search" onClick={() => setQuery("")}><X className="h-4 w-4" /></button>
            )}
          </div>
          {query.trim().length >= 2 && (
            <ul className="max-h-56 overflow-y-auto rounded-md border border-border" aria-label="ICD-10 results">
              {searching && results.length === 0 ? (
                <li className="px-2 py-2 text-sm text-muted-foreground">Searching…</li>
              ) : results.length === 0 ? (
                <li className="px-2 py-2 text-sm text-muted-foreground">No matching codes. The full ICD-10 list may not be loaded yet.</li>
              ) : results.map((r) => (
                <li key={r.code}>
                  <button
                    type="button"
                    className="w-full px-2 py-1.5 text-left text-sm hover:bg-muted disabled:opacity-50"
                    disabled={diagnoses.some((d) => d.code === r.code)}
                    onClick={() => void add(r.code)}
                  >
                    <span className="font-mono font-medium">{r.code}</span> {r.description}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

// Treatment plan ------------------------------------------------------------------------------

const PlanSection = ({ encounter, canEdit, onSaved }: { encounter: Encounter; canEdit: boolean; onSaved: () => void }) => {
  const [plan, setPlan] = useState(encounter.treatment_plan ?? "");
  const [saving, setSaving] = useState(false);
  useEffect(() => setPlan(encounter.treatment_plan ?? ""), [encounter.treatment_plan]);

  if (!canEdit) {
    return encounter.treatment_plan
      ? <p className="whitespace-pre-wrap break-words text-sm">{encounter.treatment_plan}</p>
      : <p className="text-sm text-muted-foreground">No treatment plan.</p>;
  }
  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("encounters").update({ treatment_plan: plan.trim() || null }).eq("id", encounter.id);
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't save the plan."));
      return;
    }
    toast.success("Plan saved.");
    onSaved();
  };
  return (
    <div className="space-y-2">
      <Label htmlFor="enc-plan-text" className="sr-only">Treatment plan</Label>
      <Textarea id="enc-plan-text" rows={3} maxLength={5000} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Shown to the patient in the portal after signing" />
      <Button size="sm" variant="outline" onClick={() => void save()} disabled={saving || plan === (encounter.treatment_plan ?? "")}>Save plan</Button>
    </div>
  );
};

// Prescriptions -----------------------------------------------------------------------------------

const EMPTY_RX = { medication_name: "", dosage: "", frequency: "", duration: "", instructions: "" };

const PrescriptionsSection = ({
  encounter,
  prescriptions,
  canAdd,
  canCancel,
  onChanged,
}: {
  encounter: Encounter;
  prescriptions: Prescription[];
  canAdd: boolean;
  canCancel: boolean;
  onChanged: () => void;
}) => {
  const [form, setForm] = useState(EMPTY_RX);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const complete = form.medication_name.trim() && form.dosage.trim() && form.frequency.trim() && form.duration.trim();

  const save = async () => {
    if (!complete) return;
    setSaving(true);
    const { error } = await supabase.from("prescriptions").insert({
      practice_id: encounter.practice_id,
      site_id: encounter.site_id,
      patient_id: encounter.patient_id,
      provider_id: encounter.provider_id,
      encounter_id: encounter.id,
      medication_name: form.medication_name.trim(),
      dosage: form.dosage.trim(),
      frequency: form.frequency.trim(),
      duration: form.duration.trim(),
      instructions: form.instructions.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't add the prescription."));
      return;
    }
    setForm(EMPTY_RX);
    setAdding(false);
    onChanged();
  };

  const cancel = async (rx: Prescription) => {
    const { error } = await supabase.from("prescriptions").update({ status: "cancelled" }).eq("id", rx.id);
    if (error) toast.error(practiceErrorMessage(error, "Couldn't cancel the prescription."));
    onChanged();
  };

  return (
    <div className="space-y-2">
      {prescriptions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No prescriptions.</p>
      ) : (
        <ul className="space-y-1">
          {prescriptions.map((rx) => (
            <li key={rx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5 text-sm">
              <span className={rx.status === "cancelled" ? "text-muted-foreground line-through" : undefined}>
                <span className="font-medium">{rx.medication_name}</span> {rx.dosage} · {rx.frequency} · {rx.duration}
                {rx.instructions && <span className="block text-xs text-muted-foreground">{rx.instructions}</span>}
              </span>
              {canCancel && rx.status === "active" && (
                <Button size="sm" variant="ghost" onClick={() => void cancel(rx)}>Cancel</Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canAdd && !adding && (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />Add medication</Button>
      )}
      {canAdd && adding && (
        <div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
          {([
            ["medication_name", "Medication", "e.g. Amoxicillin"],
            ["dosage", "Dose", "e.g. 500 mg"],
            ["frequency", "How often", "e.g. Three times a day"],
            ["duration", "For how long", "e.g. 7 days"],
          ] as const).map(([key, label, placeholder]) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`rx-${key}`}>{label}</Label>
              <Input id={`rx-${key}`} value={form[key]} maxLength={200} placeholder={placeholder} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
            </div>
          ))}
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="rx-instructions">Instructions (optional)</Label>
            <Input id="rx-instructions" value={form.instructions} maxLength={500} placeholder="e.g. Take with food" onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button size="sm" onClick={() => void save()} disabled={saving || !complete}>Add</Button>
            <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setForm(EMPTY_RX); }}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
};

// Referral ------------------------------------------------------------------------------------------

const ReferralDialog = ({
  open,
  onOpenChange,
  defaultBody,
  onPrint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultBody: string;
  onPrint: (to: string, body: string) => void;
}) => {
  const [to, setTo] = useState("");
  const [body, setBody] = useState(defaultBody);
  useEffect(() => {
    if (open) setBody(defaultBody);
  }, [open, defaultBody]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Referral letter</DialogTitle>
          <DialogDescription>Diagnoses, medication and allergies from this consultation are added to the letter.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="ref-to">To</Label>
            <Input id="ref-to" value={to} maxLength={200} onChange={(e) => setTo(e.target.value)} placeholder="e.g. Dr Moyo, Physician, Princess Marina Hospital" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ref-body">Letter</Label>
            <Textarea id="ref-body" rows={8} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <Button onClick={() => onPrint(to.trim(), body.trim())} disabled={!to.trim() || !body.trim()}>
            <Printer className="mr-1 h-4 w-4" />Print
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EncounterWorkspace;
