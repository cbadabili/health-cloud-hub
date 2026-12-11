import { Fragment, useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePractice } from "@/hooks/usePractice";
import { formatDateTime, formatMoney, todayIn } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import {
  MONEY_ADMIN_ROLES, methodLabel, parseAmount, sumMethods,
  type CashierSession, type DailySummary, type SessionSummary,
} from "@/lib/billing";

/** The cash drawer: open with a float, take payments, count and close. */
const CashierPanel = () => {
  const { user } = useAuth();
  const { current, hasRole } = usePractice();
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  const [siteId, setSiteId] = useState("");
  const [session, setSession] = useState<CashierSession | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [float, setFloat] = useState("0.00");
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const currency = current?.currency ?? "BWP";
  const timezone = current?.timezone ?? "Africa/Gaborone";
  const money = (n: number | null | undefined) => formatMoney(n, currency);

  useEffect(() => {
    if (!current) return;
    supabase.from("sites").select("id, name").eq("practice_id", current.practice_id).eq("active", true).order("name")
      .then(({ data }) => {
        const list = data ?? [];
        setSites(list);
        setSiteId((prev) => (list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ""));
      });
  }, [current]);

  const load = useCallback(async () => {
    if (!current || !user || !siteId) return;
    setLoading(true);
    const { data } = await supabase.from("cashier_sessions").select("*")
      .eq("practice_id", current.practice_id).eq("site_id", siteId).eq("opened_by", user.id).is("closed_at", null)
      .maybeSingle();
    setSession(data ?? null);
    if (data) {
      const { data: s } = await supabase.rpc("cashier_session_summary", { _session_id: data.id });
      setSummary((s ?? null) as unknown as SessionSummary | null);
    } else {
      setSummary(null);
    }
    setLoading(false);
  }, [current, user, siteId]);

  useEffect(() => { void load(); }, [load]);

  const open = async () => {
    const amount = parseAmount(float, { allowZero: true });
    if (amount === null) return toast.error("Enter the float in the drawer, e.g. 200.00 (or 0).");
    setBusy(true);
    const { error } = await supabase.rpc("open_cashier_session", { _site_id: siteId, _opening_float: amount });
    setBusy(false);
    if (error) return toast.error(practiceErrorMessage(error, "Couldn't open the drawer."));
    toast.success("Cash drawer opened.");
    void load();
  };

  const close = async () => {
    if (!session) return;
    const amount = parseAmount(counted, { allowZero: true });
    if (amount === null) return toast.error("Count the cash in the drawer and enter the total.");
    setBusy(true);
    const { data, error } = await supabase.rpc("close_cashier_session", { _session_id: session.id, _counted_cash: amount, _notes: notes.trim() || null });
    setBusy(false);
    if (error) return toast.error(practiceErrorMessage(error, "Couldn't close the drawer."));
    const result = data as unknown as { variance: number } | null;
    const variance = Number(result?.variance ?? 0);
    toast.success(variance === 0 ? "Drawer closed. The cash balances." : `Drawer closed. ${variance > 0 ? "Over" : "Short"} by ${money(Math.abs(variance))}.`);
    setCounted("");
    setNotes("");
    void load();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Cash drawer</CardTitle>
          <CardDescription>Open your drawer before taking cash. Card, EFT and medical-aid payments don't need it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sites.length > 1 && (
            <div className="max-w-xs space-y-1">
              <Label htmlFor="cashier-site">Site</Label>
              <Select value={siteId} onValueChange={(v) => { if (v) setSiteId(v); }}>
                <SelectTrigger id="cashier-site"><SelectValue /></SelectTrigger>
                <SelectContent>{sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>
          ) : !session ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="cashier-float">Float in drawer</Label>
                <Input id="cashier-float" className="w-36" inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} />
              </div>
              <Button onClick={() => void open()} disabled={busy || !siteId}><Unlock className="mr-1 h-4 w-4" />Open drawer</Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm">Open since {formatDateTime(session.opened_at, timezone)} with a float of {money(session.opening_float)}.</p>
              {summary && (
                <dl className="grid max-w-sm grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {Object.entries(summary.by_method).map(([m, v]) => (
                    <Fragment key={m}><dt>{methodLabel(m)}</dt><dd className="text-right tabular-nums">{money(v)}</dd></Fragment>
                  ))}
                  <dt>Payments</dt><dd className="text-right tabular-nums">{summary.payments}</dd>
                  <dt className="font-semibold">Cash expected in drawer</dt><dd className="text-right font-semibold tabular-nums" data-testid="expected-cash">{money(summary.expected_cash)}</dd>
                </dl>
              )}
              <div className="grid max-w-md gap-3">
                <div className="space-y-1">
                  <Label htmlFor="cashier-counted">Cash counted</Label>
                  <Input id="cashier-counted" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cashier-notes">Notes (optional)</Label>
                  <Textarea id="cashier-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <Button onClick={() => void close()} disabled={busy}><Lock className="mr-1 h-4 w-4" />Count and close drawer</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      {hasRole(...MONEY_ADMIN_ROLES) && <DailySummaryCard sites={sites} />}
    </div>
  );
};

/** Owners and managers: the day's invoices, payments and drawer counts. */
const DailySummaryCard = ({ sites }: { sites: { id: string; name: string }[] }) => {
  const { current } = usePractice();
  const timezone = current?.timezone ?? "Africa/Gaborone";
  const currency = current?.currency ?? "BWP";
  const money = (n: number | null | undefined) => formatMoney(n, currency);
  const [date, setDate] = useState(() => todayIn(timezone));
  const [data, setData] = useState<DailySummary | null>(null);

  useEffect(() => {
    if (!current || !date) return;
    supabase.rpc("cashier_daily_summary", { _practice_id: current.practice_id, _date: date })
      .then(({ data: d, error }) => {
        if (error) toast.error(practiceErrorMessage(error, "Couldn't load the daily summary."));
        setData((d ?? null) as unknown as DailySummary | null);
      });
  }, [current, date]);

  const siteName = (id: string) => sites.find((s) => s.id === id)?.name ?? "";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Daily summary</CardTitle>
          <CardDescription>Invoiced, received and counted for one day, all sites.</CardDescription>
        </div>
        <Input type="date" aria-label="Day" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
      </CardHeader>
      <CardContent>
        {!data ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Invoices issued" value={String(data.invoices_issued)} />
              <Stat label="Invoiced" value={money(data.invoiced_total)} />
              <Stat label="Received" value={money(sumMethods(data.payments_by_method))} />
              <Stat label="Credited" value={money(data.credited_total)} />
            </div>
            {Object.keys(data.payments_by_method).length > 0 && (
              <p className="text-sm text-muted-foreground">
                {Object.entries(data.payments_by_method).map(([m, v]) => `${methodLabel(m)} ${money(v)}`).join(" · ")}
                {data.voided_payments > 0 ? ` · ${data.voided_payments} voided` : ""}
              </p>
            )}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Cash drawers</h3>
              {data.sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No drawers opened this day.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border text-sm">
                  {data.sessions.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                      <span>{s.cashier ?? "Staff member"}{siteName(s.site_id) ? ` · ${siteName(s.site_id)}` : ""}</span>
                      {s.closed_at ? (
                        <span className="tabular-nums">
                          Expected {money(s.expected_cash)} · counted {money(s.counted_cash)} ·{" "}
                          <span className={Number(s.variance) === 0 ? "" : "font-semibold text-destructive"}>
                            {Number(s.variance) === 0 ? "balanced" : `${Number(s.variance) > 0 ? "over" : "short"} ${money(Math.abs(Number(s.variance)))}`}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Still open</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-md border border-border p-3">
    <p className="text-lg font-semibold tabular-nums">{value}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

export default CashierPanel;
