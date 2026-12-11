import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/db";
import type { Database } from "@/integrations/database.types";
import { formatDateTime, formatTime, todayIn, zonedTimeToDate } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import PreVisitSummaryDetails from "@/components/patient/PreVisitSummaryDetails";
import { parsePreVisitSummary } from "@/lib/preVisitSummary";

type Appointment = Database["public"]["Functions"]["practice_diary"]["Returns"][number];
type Room = Pick<Database["public"]["Tables"]["rooms"]["Row"], "id" | "name" | "exclusive">;

interface Props {
  appointment: Appointment | null;
  practiceId: string;
  timezone: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}

const localDate = (iso: string, timezone: string) => {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

const NEXT: Record<string, { status: string; label: string }[]> = {
  booked: [
    { status: "checked_in", label: "Check in" },
    { status: "cancelled", label: "Cancel" },
    { status: "no_show", label: "Mark no-show" },
  ],
  checked_in: [
    { status: "in_room", label: "Move to in-room" },
    { status: "cancelled", label: "Cancel" },
  ],
  in_room: [{ status: "completed", label: "Complete visit" }],
};

const AppointmentActionsDialog = ({ appointment, practiceId, timezone, open, onOpenChange, onChanged }: Props) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [date, setDate] = useState(todayIn(timezone));
  const [time, setTime] = useState(formatTime(new Date(), timezone));
  const [minutes, setMinutes] = useState(30);
  const [roomId, setRoomId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preVisit, setPreVisit] = useState<Pick<Database["public"]["Tables"]["pre_visit_summaries"]["Row"], "summary" | "shared_at"> | null>(null);
  const [preVisitLoading, setPreVisitLoading] = useState(false);
  const isBooked = appointment?.status === "booked";

  useEffect(() => {
    if (!open || !appointment) return;
    setDate(localDate(appointment.appointment_date, timezone));
    setTime(formatTime(appointment.appointment_date, timezone));
    setMinutes(Math.max(5, Math.round((new Date(appointment.ends_at).getTime() - new Date(appointment.appointment_date).getTime()) / 60000)));
    setRoomId(appointment.room_id ?? "");
    setCancelReason("");
    setError(null);
    supabase
      .from("rooms")
      .select("id, name, exclusive")
      .eq("practice_id", practiceId)
      .eq("site_id", appointment.site_id)
      .eq("active", true)
      .order("name")
      .then(({ data }) => setRooms(data ?? []));
  }, [open, appointment, practiceId, timezone]);

  useEffect(() => {
    if (!open || !appointment) return;
    let cancelled = false;
    setPreVisit(null);
    setPreVisitLoading(true);
    supabase.from("pre_visit_summaries")
      .select("summary, shared_at")
      .eq("appointment_id", appointment.id)
      .eq("status", "shared")
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) {
          setPreVisit(data ?? null);
          setPreVisitLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [open, appointment]);

  if (!appointment) return null;

  const statusMessage = async (status: string, reason?: string) => {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("set_appointment_status", {
      _id: appointment.id,
      _status: status,
      _reason: reason ?? null,
    });
    setBusy(false);
    if (rpcError) {
      const message = practiceErrorMessage(rpcError, "Couldn't update the appointment.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success(`Appointment ${status.replace(/_/g, " ")}.`);
    onOpenChange(false);
    onChanged();
  };

  const reschedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!date || !time) return setError("Choose a date and start time.");
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("reschedule_appointment", {
      _id: appointment.id,
      _starts_at: zonedTimeToDate(date, time, timezone).toISOString(),
      _minutes: Number(minutes),
      _room_id: roomId || null,
    });
    setBusy(false);
    if (rpcError) {
      const message = practiceErrorMessage(rpcError, "Couldn't reschedule the appointment.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success("Appointment rescheduled.");
    onOpenChange(false);
    onChanged();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{appointment.patient_name}</DialogTitle>
          <DialogDescription>
            {appointment.provider_name} · {appointment.site_name} · {formatDateTime(appointment.appointment_date, timezone)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{appointment.status.replace(/_/g, " ")}</Badge>
            <span className="text-sm text-muted-foreground">{appointment.appointment_type === "telehealth" ? "Telehealth" : "In person"}</span>
          </div>
          {appointment.reason_for_visit && <p className="text-sm">Reason: {appointment.reason_for_visit}</p>}

          {preVisitLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading pre-visit summary" />}
          {preVisit && parsePreVisitSummary(preVisit.summary) && (
            <section className="rounded-lg border border-primary/20 bg-accent/30 p-4" aria-label="Shared pre-visit summary">
              <h3 className="mb-3 font-semibold">Pre-visit summary</h3>
              <PreVisitSummaryDetails summary={parsePreVisitSummary(preVisit.summary)!} sharedAt={preVisit.shared_at} timezone={timezone} />
            </section>
          )}

          {isBooked && (
            <form className="space-y-3 rounded-lg border border-border p-3" onSubmit={reschedule}>
              <h3 className="font-medium">Reschedule</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reschedule-date">Date</Label>
                  <Input id="reschedule-date" type="date" min={todayIn(timezone)} value={date} onChange={(event) => setDate(event.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reschedule-time">Start time</Label>
                  <Input id="reschedule-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reschedule-length">Length (minutes)</Label>
                  <Input id="reschedule-length" type="number" min={5} max={480} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reschedule-room">Room</Label>
                  <Select value={roomId || "none"} onValueChange={(value) => { if (value) setRoomId(value === "none" ? "" : value); }}>
                    <SelectTrigger id="reschedule-room"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No room selected</SelectItem>
                      {rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name}{room.exclusive ? " · exclusive" : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button type="submit" variant="outline" disabled={busy}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save new time
              </Button>
            </form>
          )}

          {(NEXT[appointment.status] ?? []).map(({ status, label }) => (
            <div key={status} className="space-y-2">
              {status === "cancelled" && (
                <div className="space-y-1.5">
                  <Label htmlFor="cancel-reason">Cancellation reason</Label>
                  <Textarea id="cancel-reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
                </div>
              )}
              <Button
                className="w-full sm:w-auto"
                variant={status === "cancelled" ? "destructive" : "default"}
                disabled={busy || (status === "cancelled" && !cancelReason.trim())}
                onClick={() => void statusMessage(status, status === "cancelled" ? cancelReason.trim() : undefined)}
              >
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{label}
              </Button>
            </div>
          ))}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AppointmentActionsDialog;
