import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  MapPin,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Brand from "@/components/Brand";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/db";
import type { Database } from "@/integrations/database.types";
import {
  TIME_SLOTS,
  bookingErrorMessage,
  doctorName,
  formatFee,
  localDayRange,
  slotToDate,
  toSlotTime,
  todayLocal,
} from "@/lib/booking";
import { COUNTRIES, dateKeyIn, formatDate, formatTime } from "@/lib/locale";
import {
  buildFirstVisitReason,
  filterPatientPractices,
  firstVisitError,
  normalisePatientPractice,
  type FirstVisitDetails,
  type PatientPractice,
} from "@/lib/patientOnboarding";

type BookableProvider = Database["public"]["Functions"]["list_bookable_providers"]["Returns"][number];
type Step = "practice" | "visit" | "appointment" | "complete";

const STEPS: { id: Exclude<Step, "complete">; label: string; number: number }[] = [
  { id: "practice", label: "Choose practice", number: 2 },
  { id: "visit", label: "Visit prep", number: 3 },
  { id: "appointment", label: "First appointment", number: 4 },
];

const PatientOnboarding = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("practice");
  const [practices, setPractices] = useState<PatientPractice[]>([]);
  const [providers, setProviders] = useState<BookableProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [practiceId, setPracticeId] = useState("");
  const [visit, setVisit] = useState<FirstVisitDetails>({ concern: "", started: "", additional: "" });
  const [visitError, setVisitError] = useState<string | null>(null);
  const [providerId, setProviderId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [takenSlots, setTakenSlots] = useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState("");

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [practiceResult, providerResult] = await Promise.all([
      supabase.rpc("list_patient_practices"),
      supabase.rpc("list_bookable_providers"),
    ]);
    if (practiceResult.error || providerResult.error) {
      setLoadError("We could not load the practice directory. Your sign-in is still active; please try again.");
    } else {
      setPractices((practiceResult.data ?? []).map(normalisePatientPractice));
      setProviders(providerResult.data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadDirectory(); }, [loadDirectory]);

  const selectedPractice = practices.find((practice) => practice.practice_id === practiceId);
  const practiceProviders = useMemo(
    () => providers.filter((provider) => provider.practice_id === practiceId),
    [providers, practiceId],
  );
  const selectedProvider = practiceProviders.find((provider) => provider.provider_id === providerId);
  const timezone = selectedProvider?.timezone ?? selectedPractice?.timezone ?? "Africa/Gaborone";
  const filteredPractices = filterPatientPractices(practices, search);
  const stepIndex = step === "complete" ? STEPS.length : STEPS.findIndex((item) => item.id === step);
  const visitReason = buildFirstVisitReason(visit);

  const loadTakenSlots = useCallback(async () => {
    if (!providerId || !date) {
      setTakenSlots(new Set());
      setSlotError(null);
      return;
    }
    setLoadingSlots(true);
    setSlotError(null);
    const { from, to } = localDayRange(date, timezone);
    const { data, error } = await supabase.rpc("provider_booked_slots", {
      _provider_id: providerId,
      _from: from,
      _to: to,
    });
    if (error) {
      setTakenSlots(new Set());
      setSlotError("Available times could not be checked. Please try again before booking.");
    } else {
      setTakenSlots(new Set((data ?? []).map((iso) => toSlotTime(iso, timezone))));
    }
    setLoadingSlots(false);
  }, [providerId, date, timezone]);

  useEffect(() => { void loadTakenSlots(); }, [loadTakenSlots]);

  useEffect(() => {
    if (!time || !date) return;
    const unavailable = takenSlots.has(time) || slotToDate(date, time, timezone) <= new Date();
    if (unavailable) setTime("");
  }, [takenSlots, date, time, timezone]);

  const choosePractice = (id: string) => {
    setPracticeId(id);
    setProviderId("");
    setDate("");
    setTime("");
    setBookingError(null);
  };

  const continueFromVisit = () => {
    const error = firstVisitError(visit);
    setVisitError(error);
    if (!error) setStep("appointment");
  };

  const isSlotUnavailable = (slot: string) =>
    takenSlots.has(slot) || !date || slotToDate(date, slot, timezone) <= new Date();

  const bookAppointment = async () => {
    if (!selectedProvider || !selectedPractice || !date || !time || firstVisitError(visit)) {
      setBookingError("Choose a clinician, date and available time, then try again.");
      return;
    }
    const startsAt = slotToDate(date, time, timezone);
    setBooking(true);
    setBookingError(null);
    const { data, error } = await supabase.rpc("book_appointment", {
      _provider_id: selectedProvider.provider_id,
      _starts_at: startsAt.toISOString(),
      _reason: visitReason,
    });
    setBooking(false);
    if (error || !data) {
      setBookingError(bookingErrorMessage(error) ?? "The appointment could not be booked. Your details are still here; please try again.");
      if (error?.message.includes("SLOT_TAKEN")) setTime("");
      void loadTakenSlots();
      return;
    }
    setAppointmentId(data);
    setStep("complete");
    toast.success("Your first appointment is booked.");
  };

  const maxDate = dateKeyIn(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), timezone);
  const firstName = user?.user_metadata?.first_name || "there";

  return (
    <div className="min-h-screen bg-gradient-hero">
      <header className="border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="container flex items-center justify-between gap-3 py-4">
          <Brand />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/dashboard">Exit to portal</Link>
            </Button>
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={signOut} aria-label="Sign out">
              <LogOut className="h-4 w-4 sm:mr-2" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-5xl py-8 sm:py-12">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Welcome, {firstName}</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">
            {step === "complete" ? "Your first visit is booked" : "Let’s get your first visit sorted"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            {step === "complete"
              ? "Your appointment is confirmed. You can now prepare a private summary for your care team."
              : "Your account is ready. Three short steps will connect you with a practice and book your visit."}
          </p>
        </div>

        <div className="mx-auto mt-8 max-w-3xl" aria-label="Onboarding progress">
          <Progress value={(stepIndex + 1) * 25} className="h-1.5" aria-label={`Onboarding step ${stepIndex + 1} of 4`} />
          <ol className="mt-4 grid grid-cols-4 gap-1 text-center text-[11px] sm:gap-3 sm:text-xs">
            <li className="font-semibold text-primary">
              <span className="mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="h-3.5 w-3.5" /></span>
              Account
            </li>
            {STEPS.map((item, index) => {
              const active = stepIndex === index;
              const done = stepIndex > index;
              return (
                <li key={item.id} className={active || done ? "font-semibold text-primary" : "text-muted-foreground"} aria-current={active ? "step" : undefined}>
                  <span className={`mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full border ${active ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary bg-primary/10" : "border-border bg-background"}`}>
                    {done ? <Check className="h-3.5 w-3.5" /> : item.number}
                  </span>
                  {item.label}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mx-auto mt-8 max-w-3xl">
          {step === "practice" && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5 text-primary" />Choose your practice</CardTitle>
                <CardDescription>Search by practice, branch or area. Only practices with verified clinicians offering online booking are listed.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {loading ? (
                  <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading practices" /></div>
                ) : loadError ? (
                  <Alert variant="destructive"><AlertTitle>Directory unavailable</AlertTitle><AlertDescription className="space-y-3"><p>{loadError}</p><Button variant="outline" onClick={() => void loadDirectory()}>Try again</Button></AlertDescription></Alert>
                ) : practices.length === 0 ? (
                  <div className="rounded-xl border border-border bg-muted/40 p-6 text-center">
                    <p className="font-semibold">No practices are accepting online bookings yet</p>
                    <p className="mt-2 text-sm text-muted-foreground">Please contact your practice directly. You can return here when online booking is available.</p>
                    <Button variant="outline" className="mt-4" asChild><Link to="/dashboard">Go to my portal</Link></Button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search practice, branch or area" className="pl-9" aria-label="Search practices" />
                    </div>
                    {filteredPractices.length === 0 ? (
                      <div className="py-6 text-center text-sm text-muted-foreground">No practices match “{search}”. Try another name or area.</div>
                    ) : (
                      <RadioGroup value={practiceId} onValueChange={choosePractice} className="space-y-3">
                        {filteredPractices.map((practice) => (
                          <Label key={practice.practice_id} htmlFor={`practice-${practice.practice_id}`} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                            <RadioGroupItem id={`practice-${practice.practice_id}`} value={practice.practice_id} className="mt-1" />
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold">{practice.practice_name}</span>
                              <span className="mt-1 block text-xs text-muted-foreground">{COUNTRIES[practice.country].name}</span>
                              <span className="mt-3 grid gap-2 sm:grid-cols-2">
                                {practice.locations.map((location) => (
                                  <span key={location.siteId} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span><span className="font-medium text-foreground">{location.siteName}</span>{location.address ? ` · ${location.address}` : ""}</span>
                                  </span>
                                ))}
                              </span>
                            </span>
                          </Label>
                        ))}
                      </RadioGroup>
                    )}
                  </>
                )}
                <div className="flex justify-end border-t border-border pt-5">
                  <Button disabled={!practiceId} onClick={() => setStep("visit")}>Continue to visit prep<ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === "visit" && selectedPractice && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>What would you like help with?</CardTitle>
                <CardDescription>This visit reason will accompany your booking at {selectedPractice.practice_name}. You can create a structured AI summary after booking.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="onboarding-concern">Main concern <span className="text-destructive">*</span></Label>
                  <Textarea id="onboarding-concern" rows={5} maxLength={650} value={visit.concern} onChange={(event) => { setVisit({ ...visit, concern: event.target.value }); setVisitError(null); }} placeholder="For example: I’ve had a persistent headache and would like a clinician to assess it." autoFocus />
                  <p className="text-right text-xs text-muted-foreground">{visit.concern.length}/650</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-started">When did it start? <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id="onboarding-started" maxLength={80} value={visit.started} onChange={(event) => setVisit({ ...visit, started: event.target.value })} placeholder="For example: Three days ago" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="onboarding-additional">Medicines, allergies or questions <span className="font-normal text-muted-foreground">(optional)</span></Label>
                  <Textarea id="onboarding-additional" rows={3} maxLength={200} value={visit.additional} onChange={(event) => setVisit({ ...visit, additional: event.target.value })} placeholder="Add anything you want to remember to discuss." />
                </div>
                {visitError && <Alert variant="destructive"><AlertTitle>More detail needed</AlertTitle><AlertDescription>{visitError}</AlertDescription></Alert>}
                <Alert><Sparkles className="h-4 w-4" /><AlertTitle>You stay in control</AlertTitle><AlertDescription>AI can organise these details after booking. You will review and edit that summary before choosing to share it.</AlertDescription></Alert>
                <p className="text-xs font-medium text-foreground">If this is an emergency, call your local emergency number. Do not wait for an online appointment.</p>
                <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
                  <Button variant="outline" onClick={() => setStep("practice")}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                  <Button onClick={continueFromVisit}>Choose an appointment<ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === "appointment" && selectedPractice && (
            <div className="space-y-6">
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Stethoscope className="h-5 w-5 text-primary" />Choose your clinician</CardTitle>
                  <CardDescription>{selectedPractice.practice_name} · In-person appointment, 30 minutes</CardDescription>
                </CardHeader>
                <CardContent>
                  <RadioGroup value={providerId} onValueChange={(id) => { setProviderId(id); setDate(""); setTime(""); setBookingError(null); }} className="grid gap-3 sm:grid-cols-2">
                    {practiceProviders.map((provider) => (
                      <Label key={provider.provider_id} htmlFor={`provider-${provider.provider_id}`} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                        <RadioGroupItem id={`provider-${provider.provider_id}`} value={provider.provider_id} className="mt-1" />
                        <span>
                          <span className="block font-semibold">{doctorName(provider.display_name)}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{provider.specialization ?? "General consultation"}</span>
                          {formatFee(provider.consultation_fee, provider.currency) && <span className="mt-2 block text-xs font-medium text-foreground">{formatFee(provider.consultation_fee, provider.currency)} consultation fee</span>}
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                </CardContent>
              </Card>

              {selectedProvider && (
                <Card>
                  <CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-primary" />Choose a date and time</CardTitle><CardDescription>Times are shown in {selectedProvider.practice_name}’s local time.</CardDescription></CardHeader>
                  <CardContent className="space-y-5">
                    <div className="max-w-xs space-y-2">
                      <Label htmlFor="onboarding-date">Appointment date</Label>
                      <Input id="onboarding-date" type="date" min={todayLocal(timezone)} max={maxDate} value={date} onChange={(event) => { setDate(event.target.value); setTime(""); setBookingError(null); }} />
                    </div>
                    {date && (
                      <fieldset>
                        <legend className="mb-3 text-sm font-medium">Available start times</legend>
                        {loadingSlots ? (
                          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Checking availability…</p>
                        ) : slotError ? (
                          <Alert variant="destructive"><AlertDescription className="space-y-3"><p>{slotError}</p><Button variant="outline" size="sm" onClick={() => void loadTakenSlots()}>Check again</Button></AlertDescription></Alert>
                        ) : (
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                            {TIME_SLOTS.map((slot) => {
                              const unavailable = isSlotUnavailable(slot);
                              return <Button key={slot} type="button" variant={time === slot ? "default" : "outline"} disabled={unavailable} aria-pressed={time === slot} onClick={() => { setTime(slot); setBookingError(null); }} className="px-2"><Clock className="mr-1.5 h-3.5 w-3.5" />{slot}</Button>;
                            })}
                          </div>
                        )}
                        <p className="mt-3 text-xs text-muted-foreground">Times already booked or in the past are unavailable. The practice’s working hours are checked again when you confirm.</p>
                      </fieldset>
                    )}
                  </CardContent>
                </Card>
              )}

              {selectedProvider && date && time && (
                <Card className="border-primary/30">
                  <CardHeader><CardTitle className="text-lg">Review your first appointment</CardTitle></CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="grid gap-3 rounded-xl bg-muted/50 p-4 sm:grid-cols-2">
                      <p><span className="block text-xs text-muted-foreground">Practice</span><span className="font-medium">{selectedPractice.practice_name}</span></p>
                      <p><span className="block text-xs text-muted-foreground">Clinician</span><span className="font-medium">{doctorName(selectedProvider.display_name)}</span></p>
                      <p><span className="block text-xs text-muted-foreground">Date</span><span className="font-medium">{formatDate(slotToDate(date, time, timezone), timezone)}</span></p>
                      <p><span className="block text-xs text-muted-foreground">Time</span><span className="font-medium">{time} · 30 minutes</span></p>
                    </div>
                    <div><p className="text-xs text-muted-foreground">Visit reason shared with this booking</p><p className="mt-1 whitespace-pre-wrap leading-6">{visitReason}</p></div>
                    <Button variant="link" className="h-auto p-0" onClick={() => setStep("visit")}>Edit visit details</Button>
                  </CardContent>
                </Card>
              )}

              {bookingError && <Alert variant="destructive"><AlertTitle>Appointment not booked</AlertTitle><AlertDescription>{bookingError}</AlertDescription></Alert>}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button variant="outline" disabled={booking} onClick={() => setStep("visit")}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                <Button disabled={!selectedProvider || !date || !time || booking || loadingSlots || !!slotError} onClick={() => void bookAppointment()}>
                  {booking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                  {booking ? "Booking your appointment…" : "Confirm first appointment"}
                </Button>
              </div>
            </div>
          )}

          {step === "complete" && selectedPractice && selectedProvider && (
            <Card className="shadow-card">
              <CardHeader className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary"><CheckCircle2 className="h-8 w-8" /></span>
                <CardTitle className="pt-3">Appointment confirmed</CardTitle>
                <CardDescription>Your booking and patient record have been saved at {selectedPractice.practice_name}.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
                  <p className="font-semibold">{doctorName(selectedProvider.display_name)}</p>
                  <p className="mt-2 text-lg font-bold text-primary">{formatDate(slotToDate(date, time, timezone), timezone)} at {formatTime(slotToDate(date, time, timezone), timezone)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">In person · 30 minutes</p>
                </div>
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
                  <div className="flex items-start gap-3"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="font-semibold">Finish your visit preparation</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Turn your concerns into a structured summary with AI. Review and edit it privately; nothing is shared until you choose.</p></div></div>
                  <Button className="mt-4 w-full" onClick={() => navigate(`/dashboard?tab=visit-prep&appointment=${appointmentId}`)}><Sparkles className="mr-2 h-4 w-4" />Create my pre-visit summary</Button>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button variant="outline" className="flex-1" onClick={() => navigate("/dashboard")}>Go to my patient portal</Button>
                  <Button variant="ghost" className="flex-1" onClick={() => navigate("/dashboard?tab=appointments")}>View appointment</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};

export default PatientOnboarding;
