import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatDate, formatTime, todayIn } from "@/lib/locale";
import { generateAvailabilitySlots, localDayRange, shiftLocalDate, weekDates, type AvailabilityException, type AvailabilityWindow } from "@/lib/diary";
import { practiceErrorMessage } from "@/lib/practice";
import { usePractice } from "@/hooks/usePractice";
import AppointmentActionsDialog from "./AppointmentActionsDialog";
import BookAppointmentDialog from "./BookAppointmentDialog";

type Appointment = Database["public"]["Functions"]["practice_diary"]["Returns"][number];
type Provider = Database["public"]["Functions"]["list_bookable_providers"]["Returns"][number];
type Site = Pick<Database["public"]["Tables"]["sites"]["Row"], "id" | "name" | "timezone">;
type WeeklyHours = Pick<Database["public"]["Tables"]["provider_availability"]["Row"], "provider_id" | "site_id" | "weekday" | "start_time" | "end_time">;
type DatedException = AvailabilityException & Pick<Database["public"]["Tables"]["availability_exceptions"]["Row"], "provider_id">;

const statusText = (status: string) => status.replace(/_/g, " ");
const localDate = (iso: string, timezone: string) => {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

const Diary = () => {
  const { current } = usePractice();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<WeeklyHours[]>([]);
  const [exceptions, setExceptions] = useState<DatedException[]>([]);
  const [date, setDate] = useState(todayIn(current?.timezone ?? "Africa/Gaborone"));
  const [view, setView] = useState<"day" | "week">("day");
  const [siteId, setSiteId] = useState("all");
  const [mobileProviderId, setMobileProviderId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookProviderId, setBookProviderId] = useState<string | null>(null);
  const [bookSiteId, setBookSiteId] = useState<string | null>(null);
  const [bookStartsAt, setBookStartsAt] = useState<string | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const days = useMemo(() => (view === "day" ? [date] : weekDates(date)), [view, date]);
  const selectedSite = sites.find((site) => site.id === siteId);
  const diaryTimezone = current?.timezone ?? "Africa/Gaborone";

  useEffect(() => {
    if (!current) return;
    let active = true;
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
      setSiteId((previous) => (previous !== "all" && nextSites.some((site) => site.id === previous) ? previous : (nextSites[0]?.id ?? "all")));
      setMobileProviderId((previous) => (nextProviders.some((provider) => provider.provider_id === previous) ? previous : (nextProviders[0]?.provider_id ?? "")));
    });
    return () => {
      active = false;
    };
  }, [current]);

  const loadAppointments = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    setError(null);
    const startRange = localDayRange(days[0], diaryTimezone);
    const endRange = localDayRange(days[days.length - 1], diaryTimezone);
    const { data, error: diaryError } = await supabase.rpc("practice_diary", {
      _practice_id: current.practice_id,
      _from: startRange.from,
      _to: endRange.to,
      _site_id: siteId === "all" ? null : siteId,
    });
    if (diaryError) {
      const message = practiceErrorMessage(diaryError, "Couldn't load the diary.");
      setError(message);
      toast.error(message);
    }
    setAppointments(data ?? []);
    setLoading(false);
  }, [current, days, diaryTimezone, siteId]);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (!current || providers.length === 0 || siteId === "all") {
      setWeeklyHours([]);
      setExceptions([]);
      return;
    }
    let active = true;
    const first = days[0];
    const last = days[days.length - 1];
    Promise.all([
      supabase.from("provider_availability").select("provider_id, site_id, weekday, start_time, end_time")
        .eq("practice_id", current.practice_id).eq("site_id", siteId).in("provider_id", providers.map((provider) => provider.provider_id)),
      supabase.from("availability_exceptions").select("provider_id, date, start_time, end_time")
        .eq("practice_id", current.practice_id).in("provider_id", providers.map((provider) => provider.provider_id)).gte("date", first).lte("date", last),
    ]).then(([hoursResult, exceptionResult]) => {
      if (!active) return;
      if (hoursResult.error) setError(practiceErrorMessage(hoursResult.error, "Couldn't load provider hours."));
      if (exceptionResult.error) setError(practiceErrorMessage(exceptionResult.error, "Couldn't load provider exceptions."));
      setWeeklyHours(hoursResult.data ?? []);
      setExceptions(exceptionResult.data ?? []);
    });
    return () => {
      active = false;
    };
  }, [current, providers, siteId, days]);

  const appointmentsFor = (providerId: string, day: string, siteFilter = siteId) =>
    appointments.filter((appointment) =>
      appointment.provider_id === providerId
      && localDate(appointment.appointment_date, diaryTimezone) === day
      && (siteFilter === "all" || appointment.site_id === siteFilter),
    );

  const slotsFor = (provider: Provider, day: string) => {
    if (siteId === "all" || !selectedSite) return [];
    const hours: AvailabilityWindow[] = weeklyHours
      .filter((row) => row.provider_id === provider.provider_id && row.site_id === siteId)
      .map(({ weekday, start_time, end_time }) => ({ weekday, start_time, end_time }));
    const providerExceptions = exceptions.filter((row) => row.provider_id === provider.provider_id);
    const busy = appointments.filter((appointment) => appointment.provider_id === provider.provider_id
      && appointment.site_id === siteId && !["cancelled", "no_show"].includes(appointment.status));
    const now = Date.now();
    return generateAvailabilitySlots(day, diaryTimezone, hours, providerExceptions).filter((slot) => {
      const starts = new Date(slot.startsAt).getTime();
      const ends = starts + 30 * 60 * 1000;
      // Times that have passed can't be booked (the database refuses them); use Walk-in instead.
      if (starts <= now) return false;
      return !busy.some((appointment) => new Date(appointment.appointment_date).getTime() < ends
        && new Date(appointment.ends_at).getTime() > starts);
    });
  };

  const beginBooking = (providerId?: string, startsAt?: string) => {
    setBookProviderId(providerId ?? current?.provider_id ?? providers[0]?.provider_id ?? null);
    setBookSiteId(siteId === "all" ? sites[0]?.id ?? null : siteId);
    setBookStartsAt(startsAt ?? null);
    setBookOpen(true);
  };

  const shiftDate = (amount: number) => setDate((value) => shiftLocalDate(value, amount * (view === "week" ? 7 : 1)));
  const providerColumn = (provider: Provider, day: string) => {
    const items = appointmentsFor(provider.provider_id, day);
    const slots = slotsFor(provider, day);
    return (
      <Card key={`${provider.provider_id}-${day}`} className="min-w-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{provider.display_name}</CardTitle>
          <p className="text-xs text-muted-foreground">{view === "week" ? formatDate(new Date(`${day}T12:00:00Z`), "UTC") : day}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length ? items.map((appointment) => (
            <button
              key={appointment.id}
              type="button"
              className="w-full rounded-md border border-border p-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setSelectedAppointment(appointment)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-medium">{formatTime(appointment.appointment_date, diaryTimezone)} · {appointment.patient_name}</span>
                <Badge variant="secondary">{statusText(appointment.status)}</Badge>
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{appointment.site_name}{appointment.room_name ? ` · ${appointment.room_name}` : ""}</span>
            </button>
          )) : <p className="text-sm text-muted-foreground">No appointments.</p>}
          <div className="space-y-2 border-t border-border pt-3">
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><Clock className="h-3.5 w-3.5" />Available starts</p>
            {siteId === "all" ? (
              <p className="text-xs text-muted-foreground">Choose a site to show open times.</p>
            ) : slots.length ? (
              <div className="flex flex-wrap gap-1.5">
                {slots.map((slot) => (
                  <Button key={slot.startsAt} size="sm" variant="outline" onClick={() => beginBooking(provider.provider_id, slot.startsAt)}>
                    {slot.time}
                  </Button>
                ))}
              </div>
            ) : <p className="text-xs text-muted-foreground">No open times in these hours.</p>}
          </div>
        </CardContent>
      </Card>
    );
  };

  const dayLabel = (day: string) => formatDate(new Date(`${day}T12:00:00.000Z`), "UTC");
  const visibleProvider = providers.find((provider) => provider.provider_id === mobileProviderId) ?? providers[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_auto_minmax(12rem,1fr)] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="diary-date">Date</Label>
            <Input id="diary-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="flex gap-1">
            <Button aria-label="Previous date range" variant="outline" size="icon" onClick={() => shiftDate(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" onClick={() => setDate(todayIn(diaryTimezone))}>Today</Button>
            <Button aria-label="Next date range" variant="outline" size="icon" onClick={() => shiftDate(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="diary-site">Site</Label>
            <Select value={siteId} onValueChange={(value) => { if (value) setSiteId(value); }}>
              <SelectTrigger id="diary-site"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sites</SelectItem>
                {sites.map((site) => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border p-1">
            <Button size="sm" variant={view === "day" ? "secondary" : "ghost"} onClick={() => setView("day")}>Day</Button>
            <Button size="sm" variant={view === "week" ? "secondary" : "ghost"} onClick={() => setView("week")}>Week</Button>
          </div>
          <Button onClick={() => beginBooking()}><Plus className="mr-2 h-4 w-4" />Book</Button>
        </div>
      </div>

      {view === "day" && (
        <div className="space-y-3 md:hidden">
          <div className="space-y-1.5">
            <Label htmlFor="diary-provider">Provider</Label>
            <Select value={visibleProvider?.provider_id ?? ""} onValueChange={(value) => { if (value) setMobileProviderId(value); }}>
              <SelectTrigger id="diary-provider"><SelectValue placeholder="Choose provider" /></SelectTrigger>
              <SelectContent>{providers.map((provider) => <SelectItem key={provider.provider_id} value={provider.provider_id}>{provider.display_name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {visibleProvider && providerColumn(visibleProvider, date)}
        </div>
      )}

      {view === "day" && (
        <div className="hidden gap-3 overflow-x-auto pb-2 md:grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, providers.length)}, minmax(220px, 1fr))` }}>
          {providers.map((provider) => providerColumn(provider, date))}
        </div>
      )}

      {view === "week" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {days.map((day) => (
            <Card key={day}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="h-4 w-4" />{dayLabel(day)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {providers.map((provider) => {
                  const items = appointmentsFor(provider.provider_id, day);
                  const slots = slotsFor(provider, day).slice(0, 4);
                  if (!items.length && !slots.length) return null;
                  return (
                    <section key={provider.provider_id} className="space-y-1.5 border-t border-border pt-2 first:border-0 first:pt-0">
                      <h3 className="text-sm font-medium">{provider.display_name}</h3>
                      {items.map((appointment) => (
                        <button key={appointment.id} type="button" className="block w-full rounded-md border border-border p-2 text-left text-sm hover:bg-muted/50" onClick={() => setSelectedAppointment(appointment)}>
                          {formatTime(appointment.appointment_date, diaryTimezone)} · {appointment.patient_name}
                          <span className="block text-xs text-muted-foreground">{statusText(appointment.status)}</span>
                        </button>
                      ))}
                      {slots.map((slot) => <Button key={slot.startsAt} size="sm" variant="outline" onClick={() => beginBooking(provider.provider_id, slot.startsAt)}>{slot.time}</Button>)}
                    </section>
                  );
                })}
                {!providers.length && <p className="text-sm text-muted-foreground">No active providers.</p>}
                {!!providers.length && !providers.some((provider) => appointmentsFor(provider.provider_id, day).length || slotsFor(provider, day).length) && (
                  <p className="text-sm text-muted-foreground">No appointments or open times.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {loading && <p role="status" className="text-sm text-muted-foreground">Loading diary…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!loading && !providers.length && <p className="rounded-lg border border-border p-6 text-center text-muted-foreground">No active verified providers are available in this practice.</p>}

      <BookAppointmentDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        initialProviderId={bookProviderId}
        initialSiteId={bookSiteId}
        initialStartsAt={bookStartsAt}
        onBooked={() => void loadAppointments()}
      />
      <AppointmentActionsDialog
        appointment={selectedAppointment}
        practiceId={current?.practice_id ?? ""}
        timezone={diaryTimezone}
        open={!!selectedAppointment}
        onOpenChange={(open) => !open && setSelectedAppointment(null)}
        onChanged={() => void loadAppointments()}
      />
    </div>
  );
};

export default Diary;
