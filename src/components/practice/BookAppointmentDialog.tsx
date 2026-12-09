import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatTime, todayIn, zonedTimeToDate } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import { searchPracticePatients, type PracticePatient } from "@/lib/practicePatients";
import { usePractice } from "@/hooks/usePractice";

type Provider = Database["public"]["Functions"]["list_bookable_providers"]["Returns"][number];
type Site = Pick<Database["public"]["Tables"]["sites"]["Row"], "id" | "name" | "timezone">;
type Room = Pick<Database["public"]["Tables"]["rooms"]["Row"], "id" | "name" | "exclusive">;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient?: PracticePatient | null;
  initialProviderId?: string | null;
  initialSiteId?: string | null;
  initialStartsAt?: string | null;
  defaultMinutes?: number;
  onBooked?: (appointmentId: string) => void;
}

const dateAt = (iso: string, timezone: string) => {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

const BookAppointmentDialog = ({
  open,
  onOpenChange,
  patient: initialPatient = null,
  initialProviderId = null,
  initialSiteId = null,
  initialStartsAt = null,
  defaultMinutes = 30,
  onBooked,
}: Props) => {
  const { current, hasRole } = usePractice();
  const canOverride = hasRole("owner", "manager", "receptionist");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [providerId, setProviderId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [patientQuery, setPatientQuery] = useState("");
  const [patients, setPatients] = useState<PracticePatient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PracticePatient | null>(initialPatient);
  const [date, setDate] = useState(todayIn(current?.timezone ?? "Africa/Gaborone"));
  const [time, setTime] = useState(formatTime(new Date(), current?.timezone ?? "Africa/Gaborone"));
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [type, setType] = useState("in_person");
  const [reason, setReason] = useState("");
  const [force, setForce] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !current) return;
    let active = true;
    setLoading(true);
    Promise.all([
      supabase.from("sites").select("id, name, timezone").eq("practice_id", current.practice_id).eq("active", true).order("name"),
      supabase.rpc("list_bookable_providers"),
    ]).then(([siteResult, providerResult]) => {
      if (!active) return;
      if (siteResult.error) setError(practiceErrorMessage(siteResult.error, "Couldn't load practice sites."));
      if (providerResult.error) setError(practiceErrorMessage(providerResult.error, "Couldn't load providers."));
      const nextSites = siteResult.data ?? [];
      const nextProviders = (providerResult.data ?? []).filter((provider) => provider.practice_id === current.practice_id);
      setSites(nextSites);
      setProviders(nextProviders);
      setSiteId((previous) =>
        nextSites.some((site) => site.id === (initialSiteId || previous)) ? initialSiteId || previous : (nextSites[0]?.id ?? ""),
      );
      setProviderId((previous) => {
        const preferred = initialProviderId || current.provider_id || previous;
        return nextProviders.some((provider) => provider.provider_id === preferred)
          ? preferred
          : (nextProviders[0]?.provider_id ?? "");
      });
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [open, current, initialProviderId, initialSiteId]);

  useEffect(() => {
    if (!open || !current) return;
    setSelectedPatient(initialPatient);
    setPatientQuery(initialPatient ? `${initialPatient.first_name} ${initialPatient.last_name}` : "");
    const timezone = current.timezone || "Africa/Gaborone";
    const start = initialStartsAt ? new Date(initialStartsAt) : new Date();
    setDate(dateAt(start.toISOString(), timezone));
    setTime(formatTime(start, timezone));
    setMinutes(defaultMinutes);
    setType("in_person");
    setReason("");
    setForce(false);
    setError(null);
  }, [open, initialPatient, initialStartsAt, defaultMinutes, current]);

  useEffect(() => {
    if (!open || !current || !siteId) {
      setRooms([]);
      return;
    }
    let active = true;
    supabase
      .from("rooms")
      .select("id, name, exclusive")
      .eq("practice_id", current.practice_id)
      .eq("site_id", siteId)
      .eq("active", true)
      .order("name")
      .then(({ data, error: roomError }) => {
        if (!active) return;
        if (roomError) setError(practiceErrorMessage(roomError, "Couldn't load rooms."));
        setRooms(data ?? []);
      });
    return () => {
      active = false;
    };
  }, [open, current, siteId]);

  useEffect(() => {
    if (!open || !current || !patientQuery.trim()) {
      setPatients([]);
      return;
    }
    let active = true;
    const timeout = setTimeout(async () => {
      const { data, error: searchError } = await searchPracticePatients(
        current.practice_id,
        current.country,
        patientQuery,
      );
      if (!active) return;
      if (searchError) setError(practiceErrorMessage(searchError, "Couldn't search patients."));
      setPatients(data ?? []);
    }, 250);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [open, current, patientQuery]);

  const patientName = selectedPatient ? `${selectedPatient.first_name} ${selectedPatient.last_name}` : "";

  useEffect(() => {
    if (!open || !initialStartsAt || !current) return;
    setDate(dateAt(initialStartsAt, current.timezone));
    setTime(formatTime(initialStartsAt, current.timezone));
  }, [open, initialStartsAt, current]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!current || !selectedPatient || !providerId || !siteId) {
      setError("Choose a patient, provider and site.");
      return;
    }
    if (reason.trim().length < 3) {
      setError("Enter a visit reason with at least 3 characters.");
      return;
    }
    if (!date || !time) {
      setError("Choose a date and start time.");
      return;
    }
    const timezone = current.timezone;
    const localStart = zonedTimeToDate(date, time, timezone).toISOString();
    setBusy(true);
    setError(null);
    const { data, error: bookingError } = await supabase.rpc("staff_book_appointment", {
      _patient_id: selectedPatient.id,
      _provider_id: providerId,
      _site_id: siteId,
      _room_id: roomId || null,
      _starts_at: localStart,
      _minutes: Number(minutes),
      _type: type,
      _reason: reason.trim(),
      _force: canOverride && force,
    });
    setBusy(false);
    if (bookingError || !data) {
      const message = practiceErrorMessage(bookingError, "Couldn't book this appointment.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success("Appointment booked.");
    onOpenChange(false);
    onBooked?.(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Book appointment</DialogTitle>
          <DialogDescription>Choose a patient and a time. The booking is checked against provider hours and room availability.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="booking-patient">Patient</Label>
            {selectedPatient ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
                <span>{patientName}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedPatient(null)}>Change</Button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="booking-patient"
                    className="pl-9"
                    placeholder="Search by patient name, phone, ID or birth date"
                    value={patientQuery}
                    onChange={(event) => setPatientQuery(event.target.value)}
                  />
                </div>
                {patients.length > 0 && (
                  <ul className="max-h-36 divide-y divide-border overflow-y-auto rounded-md border border-border">
                    {patients.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          className="w-full p-2 text-left text-sm hover:bg-muted"
                          onClick={() => {
                            setSelectedPatient(patient);
                            setPatientQuery(`${patient.first_name} ${patient.last_name}`);
                            setPatients([]);
                          }}
                        >
                          {patient.last_name}, {patient.first_name}
                          {patient.phone_e164 && <span className="ml-2 text-muted-foreground">{patient.phone_e164}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* Radix Select reports an empty value when its options are replaced while loading;
              ignore it so a pre-filled provider, site or room isn't wiped. */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="booking-provider">Provider</Label>
              <Select value={providerId} onValueChange={(value) => { if (value) setProviderId(value); }} disabled={loading}>
                <SelectTrigger id="booking-provider"><SelectValue placeholder="Choose provider" /></SelectTrigger>
                <SelectContent>
                  {providers.map((provider) => <SelectItem key={provider.provider_id} value={provider.provider_id}>{provider.display_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="booking-site">Site</Label>
              <Select value={siteId} onValueChange={(value) => { if (!value) return; setSiteId(value); setRoomId(""); }} disabled={loading}>
                <SelectTrigger id="booking-site"><SelectValue placeholder="Choose site" /></SelectTrigger>
                <SelectContent>
                  {sites.map((site) => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="booking-date">Date</Label>
              <Input id="booking-date" type="date" value={date} min={todayIn(current?.timezone ?? "Africa/Gaborone")} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="booking-time">Start time ({current?.timezone})</Label>
              <Input id="booking-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="booking-room">Room</Label>
              <Select value={roomId || "none"} onValueChange={(value) => { if (value) setRoomId(value === "none" ? "" : value); }}>
                <SelectTrigger id="booking-room"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No room selected</SelectItem>
                  {rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name}{room.exclusive ? " · exclusive" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="booking-length">Length</Label>
              <Select value={String(minutes)} onValueChange={(value) => { if (value) setMinutes(Number(value)); }}>
                <SelectTrigger id="booking-length"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[15, 30, 45, 60, 90, 120].map((value) => <SelectItem key={value} value={String(value)}>{value} minutes</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="booking-type">Visit type</Label>
            <Select value={type} onValueChange={(value) => { if (value) setType(value); }}>
              <SelectTrigger id="booking-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="in_person">In person</SelectItem>
                <SelectItem value="telehealth">Telehealth</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="booking-reason">Reason for visit</Label>
            <Textarea id="booking-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} />
          </div>

          {canOverride && (
            <label className="flex items-start gap-2 rounded-md border border-border p-3 text-sm">
              <Checkbox checked={force} onCheckedChange={(checked) => setForce(checked === true)} />
              <span>Book outside the provider's availability and record an override.</span>
            </label>
          )}

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {loading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading practice choices…</p>}
          {!loading && (providers.length === 0 || sites.length === 0) && <p role="status" className="text-sm text-muted-foreground">No active providers or sites are available.</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || loading || !selectedPatient || providers.length === 0 || sites.length === 0}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Book appointment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BookAppointmentDialog;
