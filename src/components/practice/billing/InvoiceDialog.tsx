import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, FileCheck2, Loader2, Plus, Printer, Receipt, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { usePractice } from "@/hooks/usePractice";
import { formatDateTime, formatMoney, type CurrencyCode } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import {
  MONEY_ADMIN_ROLES, PAYMENT_METHOD_LABELS, methodLabel, newIdempotencyKey, parseAmount, parseQuantity,
  settledTotals, statusBadgeClass, statusLabel, type InvoiceDetails, type InvoiceLine, type PaymentMethod, type TariffItem,
} from "@/lib/billing";
import { usePrintSheet } from "@/components/practice/encounters/PrintSheet";
import { InvoicePrint, ReceiptPrint } from "./BillingPrint";

const ICD10 = /^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$/;
const CUSTOM = "__custom";

interface Props {
  invoiceId: string | null;
  onOpenChange: (open: boolean) => void;
  /** Called after anything that changes the invoice's status or totals. */
  onChanged?: () => void;
}

/** One invoice: build a draft, issue it, take payments, credit, print. */
const InvoiceDialog = ({ invoiceId, onOpenChange, onChanged }: Props) => {
  const { current, hasRole } = usePractice();
  const canAdminMoney = hasRole(...MONEY_ADMIN_ROLES);
  const { print, sheet } = usePrintSheet();

  const [details, setDetails] = useState<InvoiceDetails | null>(null);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [tariffs, setTariffs] = useState<TariffItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Draft: new line and medical aid details.
  const [tariffId, setTariffId] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [icd10, setIcd10] = useState("");
  const [scheme, setScheme] = useState("");
  const [member, setMember] = useState("");

  // Payment.
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [payReference, setPayReference] = useState("");
  const [payKey, setPayKey] = useState(newIdempotencyKey);

  // Credit and void.
  const [creditOpen, setCreditOpen] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [voidTarget, setVoidTarget] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [confirmIssue, setConfirmIssue] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const currency: CurrencyCode = details?.currency ?? current?.currency ?? "BWP";
  const money = (n: number | null | undefined) => formatMoney(n, currency);

  const load = useCallback(async () => {
    if (!invoiceId) return;
    setLoading(true);
    const [detailRes, lineRes] = await Promise.all([
      supabase.rpc("invoice_print_details", { _invoice_id: invoiceId }),
      supabase.from("invoice_lines").select("*").eq("invoice_id", invoiceId).order("created_at"),
    ]);
    if (detailRes.error) toast.error(practiceErrorMessage(detailRes.error, "Couldn't load the invoice."));
    const d = (detailRes.data ?? null) as unknown as InvoiceDetails | null;
    setDetails(d);
    setLines(lineRes.data ?? []);
    if (d) {
      setScheme(d.medical_aid_scheme ?? "");
      setMember(d.member_number ?? "");
      setPayAmount(Number(d.balance) > 0 ? Number(d.balance).toFixed(2) : "");
      setPayMethod(d.medical_aid_scheme ? "medical_aid" : "cash");
    }
    setLoading(false);
  }, [invoiceId]);

  useEffect(() => {
    if (!invoiceId) {
      setDetails(null);
      setLines([]);
      return;
    }
    void load();
  }, [invoiceId, load]);

  useEffect(() => {
    if (!invoiceId || !current) return;
    supabase.from("tariff_items").select("*").eq("practice_id", current.practice_id).eq("active", true).order("code")
      .then(({ data }) => setTariffs(data ?? []));
  }, [invoiceId, current]);

  const isDraft = details?.status === "draft";
  const isOpen = details?.status === "issued" || details?.status === "part_paid";
  const totals = useMemo(() => (details ? settledTotals(details) : { paid: 0, credited: 0 }), [details]);
  const selectedTariff = tariffs.find((t) => t.id === tariffId);

  const run = async (label: string, fn: () => Promise<{ error: { message?: string } | null }>, success?: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) {
      toast.error(practiceErrorMessage(error, `Couldn't ${label}.`));
      return false;
    }
    if (success) toast.success(success);
    await load();
    onChanged?.();
    return true;
  };

  const addLine = async () => {
    if (!invoiceId || !current) return;
    const qty = parseQuantity(quantity);
    if (qty === null) return toast.error("Enter a quantity greater than zero.");
    const code = icd10.trim().toUpperCase();
    if (code && !ICD10.test(code)) return toast.error("Enter an ICD-10 code such as J06.9, or leave it empty.");
    let row: { tariff_item_id: string | null; code: string | null; description: string; unit_price: number };
    if (tariffId && tariffId !== CUSTOM && selectedTariff) {
      row = { tariff_item_id: selectedTariff.id, code: selectedTariff.code, description: selectedTariff.description, unit_price: Number(selectedTariff.unit_price) };
    } else {
      const price = parseAmount(customPrice, { allowZero: true });
      if (!customDescription.trim()) return toast.error("Describe the item.");
      if (price === null) return toast.error("Enter a price, e.g. 250.00.");
      row = { tariff_item_id: null, code: null, description: customDescription.trim(), unit_price: price };
    }
    const ok = await run("add the line", async () =>
      supabase.from("invoice_lines").insert({ ...row, practice_id: current.practice_id, invoice_id: invoiceId, quantity: qty, icd10_code: code || null }),
    );
    if (ok) {
      setTariffId("");
      setCustomDescription("");
      setCustomPrice("");
      setQuantity("1");
      setIcd10("");
    }
  };

  const removeLine = (lineId: string) => run("remove the line", async () => supabase.from("invoice_lines").delete().eq("id", lineId));

  const saveMedicalAid = () => {
    if (!invoiceId) return;
    return run("save the medical aid details", async () =>
      supabase.from("invoices").update({ medical_aid_scheme: scheme.trim() || null, member_number: member.trim() || null }).eq("id", invoiceId),
      "Medical aid details saved.",
    );
  };

  const issue = async () => {
    if (!invoiceId) return;
    setConfirmIssue(false);
    if (scheme.trim() !== (details?.medical_aid_scheme ?? "") || member.trim() !== (details?.member_number ?? "")) {
      const saved = await saveMedicalAid();
      if (!saved) return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("issue_invoice", { _invoice_id: invoiceId });
    setBusy(false);
    if (error) return toast.error(practiceErrorMessage(error, "Couldn't issue the invoice."));
    toast.success(`Invoice ${data} issued.`);
    await load();
    onChanged?.();
  };

  const discard = async () => {
    if (!invoiceId) return;
    setConfirmDiscard(false);
    const ok = await run("discard the draft", async () => supabase.rpc("discard_draft_invoice", { _invoice_id: invoiceId }), "Draft discarded.");
    if (ok) onOpenChange(false);
  };

  const takePayment = async () => {
    if (!invoiceId) return;
    const amount = parseAmount(payAmount);
    if (amount === null) return toast.error("Enter the amount received, e.g. 250.00.");
    if (details && amount > Number(details.balance)) return toast.error(`The balance is ${money(details.balance)}. Enter that or less.`);
    const ok = await run("record the payment", async () =>
      supabase.rpc("record_payment", {
        _invoice_id: invoiceId, _amount: amount, _method: payMethod,
        _reference: payReference.trim() || null, _idempotency_key: payKey,
      }),
      `Payment of ${money(amount)} recorded.`,
    );
    if (ok) {
      setPayReference("");
      setPayKey(newIdempotencyKey());
    }
  };

  const credit = async () => {
    if (!invoiceId) return;
    const amount = parseAmount(creditAmount);
    if (amount === null) return toast.error("Enter the amount to credit.");
    if (creditReason.trim().length < 3) return toast.error("Enter a reason for the credit note.");
    const ok = await run("credit the invoice", async () =>
      supabase.rpc("credit_invoice", { _invoice_id: invoiceId, _amount: amount, _reason: creditReason.trim() }),
      "Credit note created.",
    );
    if (ok) {
      setCreditOpen(false);
      setCreditAmount("");
      setCreditReason("");
    }
  };

  const voidPayment = async () => {
    if (!voidTarget) return;
    if (voidReason.trim().length < 3) return toast.error("Enter a reason for voiding the payment.");
    const ok = await run("void the payment", async () => supabase.rpc("void_payment", { _payment_id: voidTarget, _reason: voidReason.trim() }), "Payment voided.");
    if (ok) {
      setVoidTarget(null);
      setVoidReason("");
    }
  };

  return (
    <>
      <Dialog open={!!invoiceId} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              {details?.invoice_number ? `Invoice ${details.invoice_number}` : "Draft invoice"}
              {details && <Badge className={statusBadgeClass(details.status)}>{statusLabel(details.status)}</Badge>}
            </DialogTitle>
            <DialogDescription>
              {details ? `${details.patient_name}${details.provider_name ? ` · ${details.provider_name}` : ""}${details.site_name ? ` · ${details.site_name}` : ""}` : "Loading…"}
            </DialogDescription>
          </DialogHeader>

          {loading && !details ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading invoice…</div>
          ) : details && (
            <div className="space-y-6">
              {/* Lines */}
              <section className="space-y-2" aria-labelledby="inv-lines">
                <h3 id="inv-lines" className="font-semibold">Items</h3>
                {lines.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No items yet. Add one below.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {lines.map((l) => (
                      <li key={l.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium">{l.code ? `${l.code} · ` : ""}{l.description}</p>
                          <p className="text-muted-foreground">
                            {Number(l.quantity)} × {money(l.unit_price)}{l.icd10_code ? ` · ICD-10 ${l.icd10_code}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-medium tabular-nums">{money(l.line_total)}</span>
                          {isDraft && (
                            <Button size="icon" variant="ghost" aria-label={`Remove ${l.description}`} onClick={() => void removeLine(l.id)} disabled={busy}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <dl className="ml-auto grid max-w-xs grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <dt className="font-semibold">Total</dt><dd className="text-right font-semibold tabular-nums">{money(details.amount)}</dd>
                  {totals.paid > 0 && <><dt>Paid</dt><dd className="text-right tabular-nums">{money(totals.paid)}</dd></>}
                  {totals.credited > 0 && <><dt>Credited</dt><dd className="text-right tabular-nums">{money(totals.credited)}</dd></>}
                  {!isDraft && <><dt className="font-semibold">Balance</dt><dd className="text-right font-semibold tabular-nums" data-testid="invoice-balance">{money(details.balance)}</dd></>}
                </dl>
              </section>

              {isDraft && (
                <section className="space-y-3 rounded-md border border-dashed border-border p-3" aria-labelledby="inv-add">
                  <h3 id="inv-add" className="font-semibold">Add an item</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="inv-tariff">Item</Label>
                      <Select value={tariffId} onValueChange={(v) => { if (v) setTariffId(v); }}>
                        <SelectTrigger id="inv-tariff"><SelectValue placeholder={tariffs.length ? "Choose from the price list" : "Price list is empty — add a custom item"} /></SelectTrigger>
                        <SelectContent>
                          {tariffs.map((t) => (
                            <SelectItem key={t.id} value={t.id}>{t.code} · {t.description} · {money(t.unit_price)}</SelectItem>
                          ))}
                          <SelectItem value={CUSTOM}>Custom item…</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(tariffId === CUSTOM || (!tariffs.length && tariffId === "")) && (
                      <>
                        <div className="space-y-1">
                          <Label htmlFor="inv-desc">Description</Label>
                          <Input id="inv-desc" value={customDescription} maxLength={200} onChange={(e) => setCustomDescription(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="inv-price">Unit price</Label>
                          <Input id="inv-price" inputMode="decimal" value={customPrice} placeholder="0.00" onChange={(e) => setCustomPrice(e.target.value)} />
                        </div>
                      </>
                    )}
                    <div className="space-y-1">
                      <Label htmlFor="inv-qty">Quantity</Label>
                      <Input id="inv-qty" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="inv-icd">ICD-10 code (optional)</Label>
                      <Input id="inv-icd" value={icd10} placeholder="e.g. J06.9" maxLength={8} onChange={(e) => setIcd10(e.target.value)} />
                    </div>
                  </div>
                  <Button size="sm" onClick={() => void addLine()} disabled={busy || (!tariffId && tariffs.length > 0)}>
                    <Plus className="mr-1 h-4 w-4" />Add item
                  </Button>
                </section>
              )}

              {/* Medical aid */}
              <section className="space-y-2" aria-labelledby="inv-aid">
                <h3 id="inv-aid" className="font-semibold">Medical aid</h3>
                {isDraft ? (
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <div className="space-y-1">
                      <Label htmlFor="inv-scheme">Scheme</Label>
                      <Input id="inv-scheme" value={scheme} maxLength={100} placeholder="Leave empty for private" onChange={(e) => setScheme(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="inv-member">Member number</Label>
                      <Input id="inv-member" value={member} maxLength={50} onChange={(e) => setMember(e.target.value)} />
                    </div>
                    <Button size="sm" variant="outline" onClick={() => void saveMedicalAid()} disabled={busy}>Save</Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {details.medical_aid_scheme ? `${details.medical_aid_scheme}${details.member_number ? ` · member ${details.member_number}` : ""}` : "Private (no medical aid)"}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">Claims are submitted to the scheme outside Clinithetics for now.</p>
              </section>

              {/* Payments */}
              {!isDraft && (
                <section className="space-y-3" aria-labelledby="inv-pay">
                  <h3 id="inv-pay" className="font-semibold">Payments</h3>
                  {details.payments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No payments yet.</p>
                  ) : (
                    <ul className="divide-y divide-border rounded-md border border-border">
                      {details.payments.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                          <div className={p.voided ? "text-muted-foreground line-through" : ""}>
                            <p className="font-medium">{p.receipt_number} · {methodLabel(p.method)} · {money(p.amount)}</p>
                            <p className="text-muted-foreground">{formatDateTime(p.received_at, details.timezone)}{p.reference ? ` · ${p.reference}` : ""}</p>
                          </div>
                          <div className="flex gap-2">
                            {p.voided && <Badge variant="outline">Voided</Badge>}
                            <Button size="sm" variant="outline" onClick={() => print(<ReceiptPrint details={details} payment={p} />)}>
                              <Printer className="mr-1 h-4 w-4" />Receipt
                            </Button>
                            {canAdminMoney && !p.voided && (
                              <Button size="sm" variant="ghost" onClick={() => setVoidTarget(p.id)}><Undo2 className="mr-1 h-4 w-4" />Void</Button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {isOpen && (
                    <div className="grid gap-3 rounded-md border border-dashed border-border p-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="pay-amount">Amount received</Label>
                        <Input id="pay-amount" inputMode="decimal" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="pay-method">Method</Label>
                        <Select value={payMethod} onValueChange={(v) => { if (v) setPayMethod(v as PaymentMethod); }}>
                          <SelectTrigger id="pay-method"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="pay-ref">Reference (card slip, EFT or claim number; optional)</Label>
                        <Input id="pay-ref" value={payReference} maxLength={100} onChange={(e) => setPayReference(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2">
                        <Button onClick={() => void takePayment()} disabled={busy}>
                          {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Receipt className="mr-1 h-4 w-4" />}Record payment
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {details.status === "cancelled" && details.credit_notes.length > 0 && (
                <p className="text-sm text-muted-foreground">Cancelled by credit note {details.credit_notes.map((c) => c.credit_number).join(", ")}.</p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                {isDraft && (
                  <>
                    <Button onClick={() => setConfirmIssue(true)} disabled={busy || lines.length === 0}>
                      <FileCheck2 className="mr-1 h-4 w-4" />Issue invoice
                    </Button>
                    <Button variant="outline" onClick={() => setConfirmDiscard(true)} disabled={busy}><Ban className="mr-1 h-4 w-4" />Discard draft</Button>
                  </>
                )}
                <Button variant="outline" onClick={() => print(<InvoicePrint details={details} />)} disabled={lines.length === 0}>
                  <Printer className="mr-1 h-4 w-4" />{isDraft ? "Print draft" : "Print invoice"}
                </Button>
                {isOpen && canAdminMoney && (
                  <Button variant="outline" onClick={() => { setCreditAmount(Number(details.balance).toFixed(2)); setCreditOpen(true); }}>
                    <Undo2 className="mr-1 h-4 w-4" />Credit note
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmIssue} onOpenChange={setConfirmIssue}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Issue this invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              It gets the next invoice number and its items can no longer be changed. Mistakes are corrected with a credit note.
              Total: {details ? money(details.amount) : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void issue()}>Issue invoice</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard this draft?</AlertDialogTitle>
            <AlertDialogDescription>The draft is kept for the record as cancelled. It never had an invoice number.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep draft</AlertDialogCancel>
            <AlertDialogAction onClick={() => void discard()}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={creditOpen} onOpenChange={setCreditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Credit note</DialogTitle>
            <DialogDescription>Reduces what the patient owes. Crediting the whole balance cancels the invoice.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="credit-amount">Amount (balance {details ? money(details.balance) : ""})</Label>
              <Input id="credit-amount" inputMode="decimal" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="credit-reason">Reason</Label>
              <Textarea id="credit-reason" value={creditReason} maxLength={500} onChange={(e) => setCreditReason(e.target.value)} />
            </div>
            <Button onClick={() => void credit()} disabled={busy}>Create credit note</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!voidTarget} onOpenChange={(open) => { if (!open) { setVoidTarget(null); setVoidReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Void payment</DialogTitle>
            <DialogDescription>Use this when a payment was entered by mistake. The receipt is kept and marked voided.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="void-reason">Reason</Label>
              <Textarea id="void-reason" value={voidReason} maxLength={500} onChange={(e) => setVoidReason(e.target.value)} />
            </div>
            <Button variant="destructive" onClick={() => void voidPayment()} disabled={busy}>Void payment</Button>
          </div>
        </DialogContent>
      </Dialog>
      {sheet}
    </>
  );
};

export default InvoiceDialog;
