import { useCallback, useEffect, useState } from "react";
import { Clock, Loader2, Plus, Receipt, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatTime, todayIn } from "@/lib/locale";
import { localDayRange } from "@/lib/diary";
import { practiceErrorMessage } from "@/lib/practice";
import { usePractice } from "@/hooks/usePractice";
import AppointmentActionsDialog from "./AppointmentActionsDialog";
import BookAppointmentDialog from "./BookAppointmentDialog";
import EncounterWorkspace from "./encounters/EncounterWorkspace";
import InvoiceDialog from "./billing/InvoiceDialog";
import { BILLING_ROLES } from "@/lib/billing";

type Appointment = Database["public"]["Functions"]["practice_diary"]["Returns"][number];
type Site = Pick<Database["public"]["Tables"]["sites"]["Row"], "id" | "name">;

const GROUPS: { status: string; title: string }[] = [
  { status: "booked", title: "Waiting to arrive" },
  { status: "checked_in", title: "Checked in" },
  { status: "in_room", title: "In room" },
  { status: "completed", title: "Done" },
  { status: "other", title: "Cancelled or no-show" },
];

const NEXT: Record<string, { status: string; label: string }[]> = {
  booked: [
    { status: "checked_in", label: "Check in" },
    { status: "no_show", label: "No-show" },
    { status: "cancelled", label: "Cancel" },
  ],
  checked_in: [
    { status: "in_room", label: "Move to in-room" },
    { status: "cancelled", label: "Cancel" },
  ],
  in_room: [{ status: "completed", label: "Complete" }],
};

const TodayQueue = () => {
  const { current, hasRole } = usePractice();
  const canBill = hasRole(...BILLING_ROLES);
  const timezone = current?.timezone ?? "Africa/Gaborone";
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [encounterId, setEncounterId] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [billing, setBilling] = useState<string | null>(null);

  const bill = async (appointment: Appointment) => {
    setBilling(appointment.id);
    const { data, error: billError } = await supabase.rpc("invoice_for_appointment", { _appointment_id: appointment.id });
    setBilling(null);
    if (billError || !data) {
      toast.error(practiceErrorMessage(billError, "Couldn't open the invoice."));
      return;
    }
    setInvoiceId(data);
  };

  useEffect(() => {
    if (!current) return;
    let active = true;
    supabase.from("sites").select("id, name").eq("practice_id", current.practice_id).eq("active", true).order("name")
      .then(({ data }) => {
        if (!active) return;
        const list = data ?? [];
        setSites(list);
        setSiteId((previous) => (previous !== "all" && list.some((site) => site.id === previous) ? previous : "all"));
      });
    return () => { active = false; };
  }, [current]);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    setError(null);
    const day = todayIn(timezone);
    const range = localDayRange(day, timezone);
    const { data, error: queryError } = await supabase.rpc("practice_diary", {
      _practice_id: current.practice_id,
      _from: range.from,
      _to: range.to,
      _site_id: siteId === "all" ? null : siteId,
    });
    if (queryError) {
      const message = practiceErrorMessage(queryError, "Couldn't load today's queue.");
      setError(message);
      toast.error(message);
    }
    setAppointments(data ?? []);
    setLoading(false);
  }, [current, timezone, siteId]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (appointment: Appointment, status: string) => {
    if (status === "cancelled") {
      setSelectedAppointment(appointment);
      return;
    }
    const { error: rpcError } = await supabase.rpc("set_appointment_status", {
      _id: appointment.id,
      _status: status,
      _reason: null,
    });
    if (rpcError) {
      const message = practiceErrorMessage(rpcError, "Couldn't update the appointment.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success(`Appointment ${status.replace(/_/g, " ")}.`);
    await load();
  };

  /** Start (or reopen) the consultation for the clinician's own checked-in or in-room patient. */
  const startConsultation = async (appointment: Appointment) => {
    setStarting(appointment.id);
    const { data, error: rpcError } = await supabase.rpc("start_encounter", { _appointment_id: appointment.id });
    if (rpcError?.message?.includes("ENCOUNTER_EXISTS")) {
      const existing = await supabase.from("encounters").select("id").eq("appointment_id", appointment.id).maybeSingle();
      setStarting(null);
      if (existing.data) setEncounterId(existing.data.id);
      return;
    }
    setStarting(null);
    if (rpcError || !data) {
      toast.error(practiceErrorMessage(rpcError, "Couldn't start the consultation."));
      return;
    }
    setEncounterId(data);
    await load();
  };
  const isMine = (appointment: Appointment) => !!current?.provider_id && appointment.provider_id === current.provider_id;

  const today = todayIn(timezone);
  const grouped = (status: string) => appointments.filter((appointment) =>
    status === "other" ? ["cancelled", "no_show"].includes(appointment.status) : appointment.status === status,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{today}</p>
          <h2 className="text-xl font-semibold">Today's queue</h2>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="today-site">Site</label>
            <Select value={siteId} onValueChange={(value) => { if (value) setSiteId(value); }}>
              <SelectTrigger id="today-site" className="w-full sm:w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sites</SelectItem>
                {sites.map((site) => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setBookOpen(true)}><Plus className="mr-2 h-4 w-4" />Walk-in</Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading today's appointments…</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {GROUPS.map((group) => {
            const items = grouped(group.status).sort((a, b) => a.appointment_date.localeCompare(b.appointment_date));
            return (
              <Card key={group.status}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    {group.title}<Badge variant="secondary">{items.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {items.length === 0 ? <p className="py-3 text-sm text-muted-foreground">None.</p> : items.map((appointment) => (
                    <div key={appointment.id} className="space-y-3 rounded-lg border border-border p-3">
                      <button type="button" className="w-full text-left" onClick={() => setSelectedAppointment(appointment)}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-semibold"><Clock className="h-4 w-4 text-muted-foreground" />{formatTime(appointment.appointment_date, timezone)} · {appointment.patient_name}</span>
                          <Badge variant="outline">{appointment.provider_name}</Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{appointment.site_name}{appointment.room_name ? ` · ${appointment.room_name}` : ""} · {appointment.appointment_type === "telehealth" ? "Telehealth" : "In person"}</p>
                        {appointment.reason_for_visit && <p className="mt-1 text-sm">{appointment.reason_for_visit}</p>}
                      </button>
                      {(!!NEXT[appointment.status]?.length || (canBill && appointment.status === "completed") || (isMine(appointment) && ["checked_in", "in_room", "completed"].includes(appointment.status))) && (
                        <div className="flex flex-wrap gap-2 border-t border-border pt-2">
                          {isMine(appointment) && ["checked_in", "in_room", "completed"].includes(appointment.status) && (
                            <Button size="sm" onClick={() => void startConsultation(appointment)} disabled={starting === appointment.id}>
                              {starting === appointment.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Stethoscope className="mr-1 h-4 w-4" />}
                              {appointment.status === "checked_in" ? "Start consultation" : "Open consultation"}
                            </Button>
                          )}
                          {canBill && appointment.status === "completed" && (
                            <Button size="sm" variant="outline" onClick={() => void bill(appointment)} disabled={billing === appointment.id}>
                              {billing === appointment.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Receipt className="mr-1 h-4 w-4" />}Bill
                            </Button>
                          )}
                          {(NEXT[appointment.status] ?? []).map(({ status, label }) => (
                            <Button
                              key={status}
                              size="sm"
                              variant={status === "cancelled" ? "destructive" : "outline"}
                              onClick={() => void changeStatus(appointment, status)}
                            >
                              {label}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <BookAppointmentDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        initialSiteId={siteId === "all" ? sites[0]?.id : siteId}
        initialStartsAt={new Date().toISOString()}
        defaultMinutes={15}
        onBooked={() => void load()}
      />
      <InvoiceDialog invoiceId={invoiceId} onOpenChange={(open) => { if (!open) setInvoiceId(null); }} />
      <EncounterWorkspace encounterId={encounterId} onOpenChange={(open) => { if (!open) { setEncounterId(null); void load(); } }} />
      <AppointmentActionsDialog
        appointment={selectedAppointment}
        practiceId={current?.practice_id ?? ""}
        timezone={timezone}
        open={!!selectedAppointment}
        onOpenChange={(open) => !open && setSelectedAppointment(null)}
        onChanged={() => void load()}
      />
    </div>
  );
};

export default TodayQueue;
