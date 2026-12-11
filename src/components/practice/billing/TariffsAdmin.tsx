import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { usePractice } from "@/hooks/usePractice";
import { formatMoney } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import { isValidTariffCode, parseAmount, TARIFF_ROLES, type TariffItem } from "@/lib/billing";

/**
 * The practice's price list. Prices are copied onto each invoice line, so
 * changing a price never changes an invoice already issued.
 */
const TariffsAdmin = () => {
  const { current, hasRole } = usePractice();
  const canEdit = hasRole(...TARIFF_ROLES);
  const [items, setItems] = useState<TariffItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<TariffItem | "new" | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    const { data, error } = await supabase.from("tariff_items").select("*").eq("practice_id", current.practice_id).order("active", { ascending: false }).order("code");
    if (error) toast.error(practiceErrorMessage(error, "Couldn't load the price list."));
    setItems(data ?? []);
    setLoading(false);
  }, [current]);

  useEffect(() => { void load(); }, [load]);

  const openEditor = (item: TariffItem | "new") => {
    setEditing(item);
    setCode(item === "new" ? "" : item.code);
    setDescription(item === "new" ? "" : item.description);
    setPrice(item === "new" ? "" : Number(item.unit_price).toFixed(2));
    setActive(item === "new" ? true : item.active);
  };

  const save = async () => {
    if (!current || !editing) return;
    const amount = parseAmount(price, { allowZero: true });
    if (editing === "new" && !isValidTariffCode(code)) return toast.error("Use a code of up to 20 letters, digits, dots or dashes.");
    if (!description.trim()) return toast.error("Enter a description.");
    if (amount === null) return toast.error("Enter a price, e.g. 450.00.");
    setBusy(true);
    const { error } = editing === "new"
      ? await supabase.from("tariff_items").insert({ practice_id: current.practice_id, code: code.trim(), description: description.trim(), unit_price: amount, active })
      : await supabase.from("tariff_items").update({ description: description.trim(), unit_price: amount, active }).eq("id", editing.id);
    setBusy(false);
    if (error) return toast.error(practiceErrorMessage(error, "Couldn't save the price."));
    toast.success("Price list saved.");
    setEditing(null);
    void load();
  };

  const currency = current?.currency ?? "BWP";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Price list</CardTitle>
          <CardDescription>Consultation fees, procedures and items you bill. Changing a price doesn't change invoices already issued.</CardDescription>
        </div>
        {canEdit && <Button size="sm" onClick={() => openEditor("new")}><Plus className="mr-1 h-4 w-4" />Add price</Button>}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>
        ) : items.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">No prices yet.{canEdit ? " Add your consultation fee first." : " Ask a manager or biller to add them."}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {items.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{t.code} · {t.description}</p>
                  {!t.active && <Badge variant="outline" className="mt-1">Not in use</Badge>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums">{formatMoney(t.unit_price, currency)}</span>
                  {canEdit && (
                    <Button size="icon" variant="ghost" aria-label={`Edit ${t.code}`} onClick={() => openEditor(t)}><Pencil className="h-4 w-4" /></Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add price" : "Edit price"}</DialogTitle>
            <DialogDescription>{editing === "new" ? "The code can't be changed later." : `Code ${typeof editing === "object" && editing ? editing.code : ""}`}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {editing === "new" && (
              <div className="space-y-1">
                <Label htmlFor="tariff-code">Code</Label>
                <Input id="tariff-code" value={code} maxLength={20} placeholder="e.g. 0190" onChange={(e) => setCode(e.target.value)} />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="tariff-desc">Description</Label>
              <Input id="tariff-desc" value={description} maxLength={200} placeholder="e.g. GP consultation" onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tariff-price">Price ({currency})</Label>
              <Input id="tariff-price" inputMode="decimal" value={price} placeholder="0.00" onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Switch id="tariff-active" checked={active} onCheckedChange={setActive} />
              <Label htmlFor="tariff-active">In use</Label>
            </div>
            <Button onClick={() => void save()} disabled={busy}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default TariffsAdmin;
