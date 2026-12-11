import { Badge } from "@/components/ui/badge";
import type { PreVisitSummary } from "@/lib/preVisitSummary";
import { formatDateTime } from "@/lib/locale";

interface Props {
  summary: PreVisitSummary;
  sharedAt?: string | null;
  timezone: string;
}

const textFields: { key: keyof Pick<PreVisitSummary, "duration" | "severity" | "relevant_history" | "current_medications" | "allergies" | "additional_notes">; label: string }[] = [
  { key: "duration", label: "Duration" },
  { key: "severity", label: "Severity or impact" },
  { key: "relevant_history", label: "Relevant history" },
  { key: "current_medications", label: "Current medicines" },
  { key: "allergies", label: "Allergies" },
  { key: "additional_notes", label: "Additional notes" },
];

const List = ({ items }: { items: string[] }) => items.length ? (
  <ul className="mt-1 list-disc space-y-1 pl-5">
    {items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
  </ul>
) : <p className="mt-1 text-muted-foreground">Not provided</p>;

/** Read-only patient-reviewed summary, shared by patient and clinical screens. */
const PreVisitSummaryDetails = ({ summary, sharedAt, timezone }: Props) => (
  <div className="space-y-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">Patient reviewed</Badge>
      {sharedAt && <span className="text-xs text-muted-foreground">Shared {formatDateTime(sharedAt, timezone)}</span>}
    </div>
    <div>
      <h4 className="font-semibold text-foreground">Main concern</h4>
      <p className="mt-1 whitespace-pre-wrap">{summary.chief_concern || "Not provided"}</p>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <h4 className="font-semibold text-foreground">Reported symptoms</h4>
        <List items={summary.symptoms} />
      </div>
      <div>
        <h4 className="font-semibold text-foreground">Questions for the care team</h4>
        <List items={summary.questions} />
      </div>
      {textFields.map(({ key, label }) => (
        <div key={key}>
          <h4 className="font-semibold text-foreground">{label}</h4>
          <p className="mt-1 whitespace-pre-wrap">{summary[key] || "Not provided"}</p>
        </div>
      ))}
    </div>
    <p className="border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
      AI organised the patient's description. It is not a diagnosis; confirm the details during the visit.
    </p>
  </div>
);

export default PreVisitSummaryDetails;
