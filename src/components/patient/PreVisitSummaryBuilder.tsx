import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Calendar, FileCheck2, Loader2, LockKeyhole, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/db";
import type { Database, Json } from "@/integrations/database.types";
import { doctorName, myPortalPatientIds } from "@/lib/booking";
import { formatDate, formatTime } from "@/lib/locale";
import {
  canSavePreVisitSummary,
  linesToList,
  listToLines,
  parsePreVisitSummary,
  type PreVisitSummary,
} from "@/lib/preVisitSummary";

type Appointment = Pick<Database["public"]["Tables"]["appointments"]["Row"],
  "id" | "patient_id" | "provider_id" | "appointment_date" | "status" | "reason_for_visit">;
type SummaryRow = Database["public"]["Tables"]["pre_visit_summaries"]["Row"];
type Provider = Database["public"]["Functions"]["my_portal_provider_details"]["Returns"][number];

interface Props {
  onBookAppointment: () => void;
}

const functionErrorMessage = async (error: unknown) => {
  const response = (error as { context?: unknown })?.context;
  if (response instanceof Response) {
    try {
      const body = await response.clone().json() as { error?: unknown };
      if (typeof body.error === "string") return body.error;
    } catch {
      // Fall through to a safe, useful message.
    }
  }
  return "The summary could not be created. Your description is still here; please try again.";
};

const PreVisitSummaryBuilder = ({ onBookAppointment }: Props) => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [saved, setSaved] = useState<Record<string, SummaryRow>>({});
  const [selectedId, setSelectedId] = useState("");
  const [concerns, setConcerns] = useState("");
  const [summary, setSummary] = useState<PreVisitSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState<"draft" | "shared" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    const patientIds = await myPortalPatientIds(user.id);
    if (!patientIds.length) {
      setAppointments([]);
      setSaved({});
      setLoading(false);
      return;
    }
    const [appointmentResult, providerResult, summaryResult] = await Promise.all([
      supabase.from("appointments")
        .select("id, patient_id, provider_id, appointment_date, status, reason_for_visit")
        .in("patient_id", patientIds)
        .in("status", ["booked", "checked_in", "in_room"])
        .gte("appointment_date", new Date(Date.now() - 60 * 60 * 1000).toISOString())
        .order("appointment_date", { ascending: true }),
      supabase.rpc("my_portal_provider_details"),
      supabase.from("pre_visit_summaries").select("*").in("patient_id", patientIds),
    ]);
    const failure = appointmentResult.error || providerResult.error || summaryResult.error;
    if (failure) {
      setError("Your visit preparation could not be loaded. Please try again.");
    } else {
      setAppointments(appointmentResult.data ?? []);
      setProviders(providerResult.data ?? []);
      setSaved(Object.fromEntries((summaryResult.data ?? []).map((row) => [row.appointment_id, row])));
      setSelectedId((current) => current || appointmentResult.data?.[0]?.id || "");
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const selected = appointments.find((appointment) => appointment.id === selectedId);
  const savedRow = saved[selectedId];
  const providersById = useMemo(() => new Map(providers.map((provider) => [provider.provider_id, provider])), [providers]);
  const provider = selected ? providersById.get(selected.provider_id) : undefined;
  const timezone = provider?.timezone ?? "Africa/Gaborone";
  const shared = savedRow?.status === "shared";

  useEffect(() => {
    const row = saved[selectedId];
    const appointment = appointments.find((item) => item.id === selectedId);
    setConcerns(row?.concerns ?? appointment?.reason_for_visit ?? "");
    setSummary(parsePreVisitSummary(row?.summary));
    setError(null);
  }, [selectedId, saved, appointments]);

  const generate = async () => {
    if (!selected || concerns.trim().length < 10 || concerns.trim().length > 4000) {
      setError("Describe your concerns in 10 to 4,000 characters before creating the summary.");
      return;
    }
    setGenerating(true);
    setError(null);
    const { data, error: invokeError } = await supabase.functions.invoke("pre-visit-summary", {
      body: { appointmentId: selected.id, concerns: concerns.trim() },
    });
    setGenerating(false);
    if (invokeError) {
      setError(await functionErrorMessage(invokeError));
      return;
    }
    const parsed = parsePreVisitSummary(data?.summary);
    if (!parsed) {
      setError("The AI returned an incomplete summary. Your description is still here; please try again.");
      return;
    }
    setSummary(parsed);
    toast.success("Your summary is ready to review. Nothing has been shared yet.");
  };

  const saveSummary = async (share: boolean) => {
    if (!selected || !summary || !canSavePreVisitSummary(concerns, summary)) {
      setError("Add a main concern before saving your summary.");
      return;
    }
    setSaving(share ? "shared" : "draft");
    setError(null);
    const cleaned = {
      ...summary,
      symptoms: summary.symptoms.map((item) => item.trim()).filter(Boolean),
      questions: summary.questions.map((item) => item.trim()).filter(Boolean),
    };
    const { data, error: saveError } = await supabase.rpc("save_pre_visit_summary", {
      _appointment_id: selected.id,
      _concerns: concerns.trim(),
      _summary: cleaned as unknown as Json,
      _share: share,
    });
    setSaving(null);
    if (saveError || !data) {
      setError("Your summary could not be saved. Your edits are still here; please try again.");
      return;
    }
    setSaved((current) => ({ ...current, [selected.id]: data }));
    setSummary(parsePreVisitSummary(data.summary));
    toast.success(share || shared ? "Summary shared with your care team." : "Private draft saved. Only you can see it.");
  };

  const updateText = (key: keyof Omit<PreVisitSummary, "symptoms" | "questions">, value: string) => {
    setSummary((current) => current ? { ...current, [key]: value } : current);
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/20 bg-accent/40">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2"><Sparkles className="h-5 w-5 text-primary" aria-hidden="true" /></div>
            <div>
              <CardTitle>Prepare for your visit</CardTitle>
              <CardDescription className="mt-1 leading-6">
                Describe what is on your mind. AI will organise your words into a summary for you to review before sharing.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>This does not diagnose conditions or replace advice from your care team.</p>
          <p className="font-medium text-foreground">If this is an emergency, call your local emergency number. Do not wait for a summary.</p>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading visit preparation" /></div>
      ) : appointments.length === 0 ? (
        <Card>
          <CardHeader><CardTitle>{error ? "Visit preparation unavailable" : "No upcoming appointments"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {error ?? "Book an appointment first, then come back to prepare your summary."}
            </p>
            {error ? (
              <Button onClick={() => void load()}>Try again</Button>
            ) : (
              <Button onClick={onBookAppointment}><Calendar className="mr-2 h-4 w-4" />Book an appointment</Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">1. Choose your appointment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={selectedId} onValueChange={setSelectedId} disabled={generating || saving !== null}>
                <SelectTrigger aria-label="Appointment for pre-visit summary"><SelectValue placeholder="Choose an appointment" /></SelectTrigger>
                <SelectContent>
                  {appointments.map((appointment) => {
                    const itemProvider = providersById.get(appointment.provider_id);
                    const itemTimezone = itemProvider?.timezone ?? "Africa/Gaborone";
                    return (
                      <SelectItem key={appointment.id} value={appointment.id}>
                        {formatDate(appointment.appointment_date, itemTimezone)}, {formatTime(appointment.appointment_date, itemTimezone)} · {doctorName(itemProvider?.display_name)}
                        {saved[appointment.id]?.status === "shared" ? " · Shared" : saved[appointment.id] ? " · Draft" : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {selected && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{provider?.practice_name ?? "Your practice"}</span>
                  {savedRow && <Badge variant={shared ? "secondary" : "outline"}>{shared ? "Shared with care team" : "Private draft"}</Badge>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">2. Tell us about your concerns</CardTitle>
              <CardDescription>Include symptoms, when they started, how they affect you, relevant history and any questions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="visit-concerns">Your description</Label>
                <Textarea
                  id="visit-concerns"
                  value={concerns}
                  onChange={(event) => setConcerns(event.target.value)}
                  maxLength={4000}
                  rows={7}
                  placeholder="For example: I've had a headache for three days. Bright light makes it worse, and I'd like to ask whether my posture could be contributing."
                  disabled={generating || saving !== null}
                />
                <p className="text-right text-xs text-muted-foreground">{concerns.length}/4,000</p>
              </div>
              <Button onClick={() => void generate()} disabled={generating || saving !== null || concerns.trim().length < 10}>
                {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                {generating ? "Creating your summary…" : summary ? "Create a fresh summary" : "Create my summary"}
              </Button>
              {generating && <p className="text-sm text-muted-foreground" aria-live="polite">Organising your description. Please keep this page open.</p>}
            </CardContent>
          </Card>

          {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>We need your attention</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}

          {summary && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">3. Review and edit</CardTitle>
                <CardDescription>Check every detail. You decide what is accurate and when to share it.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="chief-concern">Main concern</Label>
                  <Input id="chief-concern" value={summary.chief_concern} onChange={(event) => updateText("chief_concern", event.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="summary-symptoms">Reported symptoms <span className="font-normal text-muted-foreground">(one per line)</span></Label>
                    <Textarea id="summary-symptoms" rows={4} value={listToLines(summary.symptoms)} onChange={(event) => setSummary({ ...summary, symptoms: linesToList(event.target.value) })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="summary-questions">Questions for your care team <span className="font-normal text-muted-foreground">(one per line)</span></Label>
                    <Textarea id="summary-questions" rows={4} value={listToLines(summary.questions)} onChange={(event) => setSummary({ ...summary, questions: linesToList(event.target.value) })} />
                  </div>
                  {([
                    ["duration", "Duration"],
                    ["severity", "Severity or impact"],
                    ["relevant_history", "Relevant history"],
                    ["current_medications", "Current medicines"],
                    ["allergies", "Allergies"],
                    ["additional_notes", "Additional notes"],
                  ] as const).map(([key, label]) => (
                    <div className="space-y-2" key={key}>
                      <Label htmlFor={`summary-${key}`}>{label}</Label>
                      <Textarea id={`summary-${key}`} rows={3} value={summary[key]} onChange={(event) => updateText(key, event.target.value)} />
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row">
                  {!shared && (
                    <Button type="button" variant="outline" onClick={() => void saveSummary(false)} disabled={saving !== null || !canSavePreVisitSummary(concerns, summary)}>
                      {saving === "draft" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LockKeyhole className="mr-2 h-4 w-4" />}
                      Save private draft
                    </Button>
                  )}
                  <Button type="button" onClick={() => void saveSummary(true)} disabled={saving !== null || !canSavePreVisitSummary(concerns, summary)}>
                    {saving === "shared" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : shared ? <FileCheck2 className="mr-2 h-4 w-4" /> : <Send className="mr-2 h-4 w-4" />}
                    {shared ? "Update shared summary" : "Share with my care team"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {shared ? "Your care team can see the latest saved version." : "Only you can see this until you choose “Share with my care team”."}
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default PreVisitSummaryBuilder;
