import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ALLERGY_SEVERITY_LABELS, type Allergy } from "@/lib/encounters";
import { practiceErrorMessage } from "@/lib/practice";

/** Hook: the patient's allergies (clinical staff only; others get an empty list from RLS). */
export const usePatientAllergies = (patientId: string | null | undefined) => {
  const [allergies, setAllergies] = useState<Allergy[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    const { data } = await supabase
      .from("patient_allergies")
      .select("*")
      .eq("patient_id", patientId)
      .order("status")
      .order("recorded_at", { ascending: false });
    setAllergies(data ?? []);
    setLoading(false);
  }, [patientId]);
  useEffect(() => {
    setAllergies([]);
    void load();
  }, [load]);
  return { allergies, loading, reload: load };
};

/** Red banner with active allergies, shown at the top of a chart or consultation. */
export const AllergyBanner = ({ allergies, loading }: { allergies: Allergy[]; loading?: boolean }) => {
  const active = allergies.filter((a) => a.status === "active");
  if (loading) return null;
  if (active.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground" data-testid="allergy-banner">
        No allergies recorded. Ask the patient and record any.
      </p>
    );
  }
  return (
    <div role="alert" data-testid="allergy-banner" className="flex gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      <p>
        <span className="font-semibold text-destructive">Allergies: </span>
        {active.map((a, i) => (
          <span key={a.id}>
            {i > 0 && ", "}
            <span className={a.severity === "severe" ? "font-semibold" : undefined}>{a.substance}</span>
            {a.reaction ? ` (${a.reaction})` : ""}
            {a.severity === "severe" ? " – severe" : ""}
          </span>
        ))}
      </p>
    </div>
  );
};

interface PanelProps {
  practiceId: string;
  patientId: string;
  allergies: Allergy[];
  canEdit: boolean;
  onChanged: () => void;
}

/** List with add and mark-inactive. Allergies are never deleted (the database refuses). */
export const AllergiesPanel = ({ practiceId, patientId, allergies, canEdit, onChanged }: PanelProps) => {
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [substance, setSubstance] = useState("");
  const [reaction, setReaction] = useState("");
  const [severity, setSeverity] = useState("moderate");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    if (!user || substance.trim().length === 0) return;
    setSaving(true);
    const { error } = await supabase.from("patient_allergies").insert({
      practice_id: practiceId,
      patient_id: patientId,
      substance: substance.trim(),
      reaction: reaction.trim() || null,
      severity,
      recorded_by: user.id,
    });
    setSaving(false);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't save the allergy."));
      return;
    }
    setSubstance("");
    setReaction("");
    setSeverity("moderate");
    setAdding(false);
    toast.success("Allergy recorded.");
    onChanged();
  };

  const setStatus = async (allergy: Allergy, status: "active" | "inactive") => {
    const { error } = await supabase.from("patient_allergies").update({ status }).eq("id", allergy.id);
    if (error) {
      toast.error(practiceErrorMessage(error, "Couldn't update the allergy."));
      return;
    }
    onChanged();
  };

  return (
    <div className="space-y-2">
      {allergies.length === 0 ? (
        <p className="text-sm text-muted-foreground">No allergies recorded.</p>
      ) : (
        <ul className="space-y-2">
          {allergies.map((allergy) => (
            <li key={allergy.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2 text-sm">
              <span className={allergy.status === "inactive" ? "text-muted-foreground line-through" : undefined}>
                <span className="font-medium">{allergy.substance}</span>
                {allergy.reaction ? ` · ${allergy.reaction}` : ""}
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={allergy.severity === "severe" && allergy.status === "active" ? "destructive" : "secondary"}>
                  {ALLERGY_SEVERITY_LABELS[allergy.severity] ?? allergy.severity}
                </Badge>
                {canEdit && (
                  <Button size="sm" variant="ghost" onClick={() => void setStatus(allergy, allergy.status === "active" ? "inactive" : "active")}>
                    {allergy.status === "active" ? "Mark inactive" : "Reactivate"}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canEdit && !adding && (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="mr-1 h-4 w-4" /> Add allergy
        </Button>
      )}
      {canEdit && adding && (
        <div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="allergy-substance">Substance</Label>
            <Input id="allergy-substance" value={substance} maxLength={200} onChange={(e) => setSubstance(e.target.value)} placeholder="e.g. Penicillin" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="allergy-reaction">Reaction</Label>
            <Input id="allergy-reaction" value={reaction} maxLength={500} onChange={(e) => setReaction(e.target.value)} placeholder="e.g. Rash" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="allergy-severity">Severity</Label>
            <Select value={severity} onValueChange={(value) => { if (value) setSeverity(value); }}>
              <SelectTrigger id="allergy-severity"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ALLERGY_SEVERITY_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <Button size="sm" onClick={() => void add()} disabled={saving || substance.trim().length === 0}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save allergy
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
};
