import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { usePractice } from "@/hooks/usePractice";
import { formatCalendarDate } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import { searchPracticePatients, type PracticePatient } from "@/lib/practicePatients";
import { newIdempotencyKey } from "@/lib/billing";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Skip the search when billing a known patient (patient sheet). */
  patient?: { id: string; name: string } | null;
  onCreated: (invoiceId: string) => void;
}

/** Start a draft invoice for a patient at a site. */
const NewInvoiceDialog = ({ open, onOpenChange, patient, onCreated }: Props) => {
  const { current } = usePractice();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PracticePatient[]>([]);
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(patient ?? null);
  const [sites, setSites] = useState<{ id: string; name: string }[]>([]);
  const [siteId, setSiteId] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setChosen(patient ?? null);
    setQuery("");
    setResults([]);
    setKey(newIdempotencyKey());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when opened or the patient changes
  }, [open, patient?.id]);

  useEffect(() => {
    if (!open || !current) return;
    supabase.from("sites").select("id, name").eq("practice_id", current.practice_id).eq("active", true).order("name")
      .then(({ data }) => {
        const list = data ?? [];
        setSites(list);
        setSiteId((prev) => (list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ""));
      });
  }, [open, current]);

  useEffect(() => {
    if (!open || !current || chosen || !query.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await searchPracticePatients(current.practice_id, current.country, query);
      setResults((data ?? []).slice(0, 10));
    }, 250);
    return () => clearTimeout(t);
  }, [open, current, chosen, query]);

  const create = async () => {
    if (!chosen || !siteId) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("create_invoice", { _patient_id: chosen.id, _site_id: siteId, _idempotency_key: key });
    setBusy(false);
    if (error || !data) return toast.error(practiceErrorMessage(error, "Couldn't start the invoice."));
    onOpenChange(false);
    onCreated(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New invoice</DialogTitle>
          <DialogDescription>Starts a draft. Add items, then issue it to give it a number.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {chosen ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
              <span className="font-medium">{chosen.name}</span>
              {!patient && <Button size="sm" variant="ghost" onClick={() => setChosen(null)}>Change</Button>}
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="new-inv-search">Patient</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="new-inv-search" className="pl-9" placeholder="Name, mobile, ID or birth date" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              {results.length > 0 && (
                <ul className="max-h-60 divide-y divide-border overflow-y-auto rounded-md border border-border">
                  {results.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="w-full p-2 text-left text-sm hover:bg-muted" onClick={() => setChosen({ id: p.id, name: `${p.first_name} ${p.last_name}` })}>
                        <span className="font-medium">{p.last_name}, {p.first_name}</span>
                        {p.date_of_birth && <span className="text-muted-foreground"> · {formatCalendarDate(p.date_of_birth)}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {sites.length > 1 && (
            <div className="space-y-1">
              <Label htmlFor="new-inv-site">Site</Label>
              <Select value={siteId} onValueChange={(v) => { if (v) setSiteId(v); }}>
                <SelectTrigger id="new-inv-site"><SelectValue /></SelectTrigger>
                <SelectContent>{sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <Button onClick={() => void create()} disabled={busy || !chosen || !siteId}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Start draft invoice
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NewInvoiceDialog;
