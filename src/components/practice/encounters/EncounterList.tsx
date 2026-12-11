import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { usePractice } from "@/hooks/usePractice";
import { formatDateTime } from "@/lib/locale";
import { practiceErrorMessage } from "@/lib/practice";
import type { EncounterListItem } from "@/lib/encounters";
import EncounterWorkspace from "./EncounterWorkspace";

interface Props {
  /** Only this patient's consultations (used on the patient sheet). */
  patientId?: string;
  /** Bump to reload, e.g. after starting a new consultation elsewhere. */
  refreshKey?: number;
  compact?: boolean;
}

/** Consultations for clinicians and nurses: open ones first, then recent signed ones. */
const EncounterList = ({ patientId, refreshKey = 0, compact = false }: Props) => {
  const { current } = usePractice();
  const [items, setItems] = useState<EncounterListItem[]>([]);
  const [openOnly, setOpenOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const timezone = current?.timezone ?? "Africa/Gaborone";

  const load = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    const { data, error } = await supabase.rpc("practice_encounters", {
      _practice_id: current.practice_id,
      _patient_id: patientId ?? null,
      _open_only: openOnly,
      _limit: patientId ? 50 : 100,
    });
    if (error) toast.error(practiceErrorMessage(error, "Couldn't load consultations."));
    setItems(data ?? []);
    setLoading(false);
  }, [current, patientId, openOnly]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const list = loading ? (
    <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Loading consultations…</div>
  ) : items.length === 0 ? (
    <p className="py-3 text-sm text-muted-foreground">
      {openOnly ? "No open consultations." : patientId ? "No consultations yet." : "No consultations yet. Start one from Today's queue or a patient's record."}
    </p>
  ) : (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => setSelected(item.id)}
            className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-left text-sm hover:bg-muted/50"
          >
            <span className="min-w-0">
              <span className="block font-medium">{patientId ? formatDateTime(item.opened_at, timezone) : item.patient_name}</span>
              <span className="block text-muted-foreground">
                {patientId ? item.provider_name : `${formatDateTime(item.opened_at, timezone)} · ${item.provider_name}`} · {item.site_name}
              </span>
              {item.reason && <span className="block truncate text-muted-foreground">{item.reason}</span>}
            </span>
            {item.status === "open" ? <Badge variant="secondary">Open</Badge> : <Badge variant="outline" className="gap-1"><Lock className="h-3 w-3" />Signed</Badge>}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {compact ? list : (
        <Card>
          <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-lg"><Stethoscope className="h-5 w-5" />Consultations</CardTitle>
            <div className="flex items-center gap-2">
              <Switch id="enc-open-only" checked={openOnly} onCheckedChange={setOpenOnly} />
              <Label htmlFor="enc-open-only">Open only</Label>
            </div>
          </CardHeader>
          <CardContent>{list}</CardContent>
        </Card>
      )}
      <EncounterWorkspace encounterId={selected} onOpenChange={(open) => { if (!open) { setSelected(null); void load(); } }} />
    </>
  );
};

export default EncounterList;
