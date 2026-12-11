import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { usePractice } from "@/hooks/usePractice";
import { formatDate, formatMoney } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import { statusBadgeClass, statusLabel, type InvoiceListItem } from "@/lib/billing";
import InvoiceDialog from "./InvoiceDialog";
import NewInvoiceDialog from "./NewInvoiceDialog";
import CashierPanel from "./CashierPanel";
import TariffsAdmin from "./TariffsAdmin";

const FILTERS: { value: string; label: string }[] = [
  { value: "open", label: "Drafts and unpaid" },
  { value: "draft", label: "Drafts" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

interface ListProps {
  /** Only this patient's invoices (patient sheet). */
  patientId?: string;
  refreshKey?: number;
  onOpen: (id: string) => void;
}

export const InvoiceList = ({ patientId, refreshKey = 0, onOpen }: ListProps) => {
  const { current } = usePractice();
  const [filter, setFilter] = useState(patientId ? "all" : "open");
  const [items, setItems] = useState<InvoiceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const timezone = current?.timezone ?? "Africa/Gaborone";

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    const status = filter === "all" || filter === "open" ? null : filter;
    const { data, error } = await supabase.rpc("practice_invoices", {
      _practice_id: current.practice_id, _status: status, _patient_id: patientId ?? null, _limit: patientId ? 50 : 200,
    });
    if (error) toast.error(practiceErrorMessage(error, "Couldn't load invoices."));
    let rows = data ?? [];
    if (filter === "open") rows = rows.filter((r) => ["draft", "issued", "part_paid"].includes(r.status));
    setItems(rows);
    setLoading(false);
  }, [current, filter, patientId]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  return (
    <div className="space-y-3">
      <div className="max-w-xs">
        <Select value={filter} onValueChange={(v) => { if (v) setFilter(v); }}>
          <SelectTrigger aria-label="Show invoices"><SelectValue /></SelectTrigger>
          <SelectContent>{FILTERS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading invoices…</div>
      ) : items.length === 0 ? (
        <p className="py-3 text-sm text-muted-foreground">No invoices here.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((inv) => (
            <li key={inv.id}>
              <button type="button" onClick={() => onOpen(inv.id)} className="w-full rounded-lg border border-border p-3 text-left hover:bg-muted/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{inv.invoice_number ?? "Draft"}{!patientId && ` · ${inv.patient_name}`}</span>
                  <Badge className={statusBadgeClass(inv.status)}>{statusLabel(inv.status)}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDate(inv.issued_at ?? inv.created_at, timezone)} · {formatMoney(inv.amount, inv.currency ?? current?.currency ?? "BWP")}
                  {["issued", "part_paid"].includes(inv.status) && ` · owes ${formatMoney(inv.balance, inv.currency ?? current?.currency ?? "BWP")}`}
                  {inv.medical_aid_scheme && ` · ${inv.medical_aid_scheme}`}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** The Billing tab for owners, managers, billers and receptionists. */
const BillingWorkspace = () => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <Tabs defaultValue="invoices" className="space-y-4">
      <TabsList>
        <TabsTrigger value="invoices">Invoices</TabsTrigger>
        <TabsTrigger value="cashier">Cashier</TabsTrigger>
        <TabsTrigger value="prices">Price list</TabsTrigger>
      </TabsList>
      <TabsContent value="invoices">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <CardTitle>Invoices</CardTitle>
            <Button size="sm" onClick={() => setNewOpen(true)}><Plus className="mr-1 h-4 w-4" />New invoice</Button>
          </CardHeader>
          <CardContent>
            <InvoiceList refreshKey={refreshKey} onOpen={setOpenId} />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="cashier"><CashierPanel /></TabsContent>
      <TabsContent value="prices"><TariffsAdmin /></TabsContent>
      <NewInvoiceDialog open={newOpen} onOpenChange={setNewOpen} onCreated={(id) => { refresh(); setOpenId(id); }} />
      <InvoiceDialog invoiceId={openId} onOpenChange={(open) => { if (!open) setOpenId(null); }} onChanged={refresh} />
    </Tabs>
  );
};

export default BillingWorkspace;
