import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Printer, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/errors";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { formatDate, formatMoney, type CurrencyCode } from "@/lib/locale";
import { statusBadgeClass, statusLabel, type InvoiceDetails, type PortalInvoice } from "@/lib/billing";
import { usePrintSheet } from "@/components/practice/encounters/PrintSheet";
import { InvoicePrint } from "@/components/practice/billing/BillingPrint";

/** Totals per currency, e.g. "P 450.00 + R 200.00" (a patient may be seen in both countries). */
const sumByCurrency = (list: PortalInvoice[], pick: (inv: PortalInvoice) => number) => {
  const totals = new Map<CurrencyCode, number>();
  for (const inv of list) {
    const cur = inv.currency ?? "BWP";
    totals.set(cur, (totals.get(cur) ?? 0) + Number(pick(inv)));
  }
  if (totals.size === 0) return formatMoney(0, "BWP");
  return [...totals].map(([cur, amt]) => formatMoney(amt, cur)).join(" + ");
};

/** The portal's invoices: issued ones only, with what is still owed. */
const PaymentHistory = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { print, sheet } = usePrintSheet();
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("my_invoices");
    if (error) toast({ variant: "destructive", title: "Error fetching invoices", description: errorMessage(error) });
    setInvoices(data ?? []);
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const printInvoice = async (id: string) => {
    setPrinting(id);
    const { data, error } = await supabase.rpc("invoice_print_details", { _invoice_id: id });
    setPrinting(null);
    if (error || !data) {
      toast({ variant: "destructive", title: "Couldn't open the invoice", description: errorMessage(error) });
      return;
    }
    print(<InvoicePrint details={data as unknown as InvoiceDetails} />);
  };

  const unpaid = invoices.filter((inv) => inv.status === "issued" || inv.status === "part_paid");
  const paid = invoices.filter((inv) => inv.status === "paid");

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 p-6 text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" />Loading invoices…
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <p role="status" className="text-sm text-muted-foreground">
        Online payment isn't available yet. Pay at your practice's front desk, by card or EFT, or through your medical aid. You can print any invoice below.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="portal-outstanding">{sumByCurrency(unpaid, (i) => i.balance)}</div>
            <p className="text-sm text-muted-foreground">Still owed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{paid.length}</div>
            <p className="text-sm text-muted-foreground">Paid invoices</p>
          </CardContent>
        </Card>
        <Card className="col-span-2 md:col-span-1">
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{invoices.length}</div>
            <p className="text-sm text-muted-foreground">All invoices</p>
          </CardContent>
        </Card>
      </div>

      {unpaid.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-500/30 dark:bg-yellow-500/10">
          <CardContent className="flex items-center gap-2 p-4 text-yellow-800 dark:text-yellow-300">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p className="text-sm">
              {unpaid.length} invoice{unpaid.length === 1 ? "" : "s"} still to pay: {sumByCurrency(unpaid, (i) => i.balance)}.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" />Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No invoices yet.</p>
          ) : (
            <ul className="space-y-3">
              {invoices.map((inv) => {
                const currency = inv.currency ?? "BWP";
                const owing = inv.status === "issued" || inv.status === "part_paid";
                return (
                  <li key={inv.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold">Invoice {inv.invoice_number}</h4>
                          <Badge className={statusBadgeClass(inv.status)}>{statusLabel(inv.status)}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {inv.practice_name}{inv.provider_name ? ` · ${inv.provider_name}` : ""} · {formatDate(inv.issued_at, inv.timezone)}
                        </p>
                        <p className="text-sm">
                          {formatMoney(inv.amount, currency)}
                          {owing && <span className="font-medium"> · {formatMoney(inv.balance, currency)} still owed</span>}
                        </p>
                        {inv.description && <p className="text-sm text-muted-foreground">{inv.description}</p>}
                      </div>
                      <Button size="sm" variant="outline" onClick={() => void printInvoice(inv.id)} disabled={printing === inv.id}>
                        {printing === inv.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Printer className="mr-1 h-4 w-4" />}Print
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      {sheet}
    </div>
  );
};

export default PaymentHistory;
