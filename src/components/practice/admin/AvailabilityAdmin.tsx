import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { todayIn } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import { usePractice } from "@/hooks/usePractice";

type Provider = Database["public"]["Functions"]["list_bookable_providers"]["Returns"][number];
type Site = Pick<Database["public"]["Tables"]["sites"]["Row"], "id" | "name">;
type Hours = Database["public"]["Tables"]["provider_availability"]["Row"];
type Exception = Database["public"]["Tables"]["availability_exceptions"]["Row"];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const AvailabilityAdmin = () => {
  const { current, hasRole } = usePractice();
  const canManageAll = hasRole("owner", "manager");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [providerId, setProviderId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [hours, setHours] = useState<Hours[]>([]);
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  const [weekday, setWeekday] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exceptionDate, setExceptionDate] = useState("");
  const [exceptionStart, setExceptionStart] = useState("");
  const [exceptionEnd, setExceptionEnd] = useState("");
  const [exceptionReason, setExceptionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!current) return;
    let active = true;
    Promise.all([
      supabase.rpc("list_bookable_providers"),
      supabase.from("sites").select("id, name").eq("practice_id", current.practice_id).eq("active", true).order("name"),
    ]).then(([providerResult, siteResult]) => {
      if (!active) return;
      if (providerResult.error) setError(practiceErrorMessage(providerResult.error, "Couldn't load providers."));
      if (siteResult.error) setError(practiceErrorMessage(siteResult.error, "Couldn't load sites."));
      const nextProviders = (providerResult.data ?? []).filter((provider) => provider.practice_id === current.practice_id);
      const nextSites = siteResult.data ?? [];
      setProviders(nextProviders);
      setSites(nextSites);
      setProviderId((previous) => {
        if (!canManageAll) return current.provider_id ?? "";
        return nextProviders.some((provider) => provider.provider_id === previous)
          ? previous
          : (nextProviders.find((provider) => provider.provider_id === current.provider_id)?.provider_id ?? nextProviders[0]?.provider_id ?? "");
      });
      setSiteId((previous) => (nextSites.some((site) => site.id === previous) ? previous : (nextSites[0]?.id ?? "")));
      setLoading(false);
    });
    return () => { active = false; };
  }, [current, canManageAll]);

  const load = useCallback(async () => {
    if (!current || !providerId) {
      setHours([]);
      setExceptions([]);
      return;
    }
    setLoading(true);
    setError(null);
    const [hoursResult, exceptionResult] = await Promise.all([
      supabase.from("provider_availability").select("*").eq("practice_id", current.practice_id)
        .eq("provider_id", providerId).order("weekday").order("start_time"),
      supabase.from("availability_exceptions").select("*").eq("practice_id", current.practice_id)
        .eq("provider_id", providerId).gte("date", todayIn(current.timezone)).order("date"),
    ]);
    if (hoursResult.error) setError(practiceErrorMessage(hoursResult.error, "Couldn't load weekly hours."));
    if (exceptionResult.error) setError(practiceErrorMessage(exceptionResult.error, "Couldn't load exceptions."));
    setHours(hoursResult.data ?? []);
    setExceptions(exceptionResult.data ?? []);
    setLoading(false);
  }, [current, providerId]);

  useEffect(() => { void load(); }, [load]);

  const resetHoursForm = () => {
    setEditingId(null);
    setWeekday("1");
    setStartTime("09:00");
    setEndTime("17:00");
  };

  const saveHours = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!current || !providerId || !siteId) return setError("Choose a provider and site.");
    if (endTime <= startTime) return setError("End time must be later than start time.");
    setBusy(true);
    setError(null);
    const values = { practice_id: current.practice_id, provider_id: providerId, site_id: siteId, weekday: Number(weekday), start_time: startTime, end_time: endTime };
    const result = editingId
      ? await supabase.from("provider_availability").update(values).eq("id", editingId)
      : await supabase.from("provider_availability").insert(values);
    setBusy(false);
    if (result.error) {
      const message = practiceErrorMessage(result.error, "Couldn't save weekly hours.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success(editingId ? "Weekly hours updated." : "Weekly hours added.");
    resetHoursForm();
    await load();
  };

  const editHours = (row: Hours) => {
    setEditingId(row.id);
    setProviderId(row.provider_id);
    setSiteId(row.site_id);
    setWeekday(String(row.weekday));
    setStartTime(row.start_time.slice(0, 5));
    setEndTime(row.end_time.slice(0, 5));
  };

  const removeHours = async (row: Hours) => {
    const { error: deleteError } = await supabase.from("provider_availability").delete().eq("id", row.id);
    if (deleteError) return toast.error(practiceErrorMessage(deleteError, "Couldn't remove these hours."));
    toast.success("Weekly hours removed.");
    await load();
  };

  const saveException = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!current || !providerId) return setError("Choose a provider.");
    if (!exceptionDate || !exceptionReason.trim()) return setError("Choose a date and enter a reason.");
    if (!!exceptionStart !== !!exceptionEnd) return setError("Enter both exception times, or leave both blank for a full-day closure.");
    if (exceptionStart && exceptionEnd <= exceptionStart) return setError("Exception end time must be later than its start.");
    setBusy(true);
    setError(null);
    const { error: insertError } = await supabase.from("availability_exceptions").insert({
      practice_id: current.practice_id,
      provider_id: providerId,
      date: exceptionDate,
      start_time: exceptionStart || null,
      end_time: exceptionEnd || null,
      reason: exceptionReason.trim(),
    });
    setBusy(false);
    if (insertError) {
      const message = practiceErrorMessage(insertError, "Couldn't save this exception.");
      setError(message);
      toast.error(message);
      return;
    }
    toast.success("Availability exception saved.");
    setExceptionDate("");
    setExceptionStart("");
    setExceptionEnd("");
    setExceptionReason("");
    await load();
  };

  const removeException = async (row: Exception) => {
    const { error: deleteError } = await supabase.from("availability_exceptions").delete().eq("id", row.id);
    if (deleteError) return toast.error(practiceErrorMessage(deleteError, "Couldn't remove this exception."));
    toast.success("Availability exception removed.");
    await load();
  };

  const chosenProvider = providers.find((provider) => provider.provider_id === providerId);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Provider availability</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="availability-provider">Provider</Label>
            {canManageAll ? (
              <Select value={providerId} onValueChange={(value) => { if (!value) return; resetHoursForm(); setProviderId(value); }}>
                <SelectTrigger id="availability-provider"><SelectValue placeholder="Choose provider" /></SelectTrigger>
                <SelectContent>{providers.map((provider) => <SelectItem key={provider.provider_id} value={provider.provider_id}>{provider.display_name}</SelectItem>)}</SelectContent>
              </Select>
            ) : <p className="rounded-md border border-border p-2 text-sm">{chosenProvider?.display_name ?? "Your provider profile"}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="availability-site">Site</Label>
            <Select value={siteId} onValueChange={(value) => { if (!value) return; resetHoursForm(); setSiteId(value); }}>
              <SelectTrigger id="availability-site"><SelectValue placeholder="Choose site" /></SelectTrigger>
              <SelectContent>{sites.map((site) => <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Weekly hours</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={saveHours} className="grid grid-cols-1 gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="availability-weekday">Day</Label>
                <Select value={weekday} onValueChange={(value) => { if (value) setWeekday(value); }}>
                  <SelectTrigger id="availability-weekday"><SelectValue /></SelectTrigger>
                  <SelectContent>{WEEKDAYS.map((day, index) => <SelectItem key={day} value={String(index)}>{day}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="availability-start">From ({current?.timezone})</Label><Input id="availability-start" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="availability-end">Until</Label><Input id="availability-end" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></div>
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={busy || !providerId || !siteId}><Plus className="mr-2 h-4 w-4" />{editingId ? "Save hours" : "Add hours"}</Button>
                {editingId && <Button type="button" variant="ghost" onClick={resetHoursForm}>Cancel edit</Button>}
              </div>
            </form>
            {loading ? <p className="text-sm text-muted-foreground">Loading weekly hours…</p> : hours.filter((row) => row.site_id === siteId).length === 0 ? (
              <p className="text-sm text-muted-foreground">No weekly hours for this site.</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {hours.filter((row) => row.site_id === siteId).map((row) => (
                  <li key={row.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="font-medium">{WEEKDAYS[row.weekday]}</p><p className="text-sm text-muted-foreground">{row.start_time.slice(0, 5)}–{row.end_time.slice(0, 5)}</p></div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${WEEKDAYS[row.weekday]} hours`} onClick={() => editHours(row)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Remove ${WEEKDAYS[row.weekday]} hours`} onClick={() => void removeHours(row)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Exceptions and leave</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={saveException} className="grid grid-cols-1 gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="exception-date">Date</Label><Input id="exception-date" type="date" min={todayIn(current?.timezone ?? "Africa/Gaborone")} value={exceptionDate} onChange={(event) => setExceptionDate(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="exception-reason">Reason</Label><Input id="exception-reason" value={exceptionReason} maxLength={240} onChange={(event) => setExceptionReason(event.target.value)} placeholder="Leave, closure, training…" /></div>
              <div className="space-y-1.5"><Label htmlFor="exception-start">Open from (optional)</Label><Input id="exception-start" type="time" value={exceptionStart} onChange={(event) => setExceptionStart(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="exception-end">Until (optional)</Label><Input id="exception-end" type="time" value={exceptionEnd} onChange={(event) => setExceptionEnd(event.target.value)} /></div>
              <div className="sm:col-span-2"><Button type="submit" disabled={busy || !providerId}><Plus className="mr-2 h-4 w-4" />Add exception</Button></div>
              <p className="sm:col-span-2 text-xs text-muted-foreground">Leave both times blank to close the whole day. Enter both to make only that interval available.</p>
            </form>
            {exceptions.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming exceptions.</p> : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {exceptions.map((row) => (
                  <li key={row.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{row.date} <Badge variant="outline" className="ml-1">{row.start_time ? `${row.start_time.slice(0, 5)}–${row.end_time?.slice(0, 5)}` : "Closed all day"}</Badge></p>
                      <p className="text-sm text-muted-foreground">{row.reason}</p>
                    </div>
                    <Button size="sm" variant="ghost" aria-label={`Remove exception for ${row.date}`} onClick={() => void removeException(row)}><Trash2 className="h-4 w-4" /></Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
};

export default AvailabilityAdmin;
