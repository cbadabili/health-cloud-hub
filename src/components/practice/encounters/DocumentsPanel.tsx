import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatFileSize } from "@/lib/doctorVerification";
import { formatDate } from "@/lib/locale";
import {
  CLINICAL_DOCUMENT_ACCEPT,
  openClinicalDocument,
  uploadClinicalDocument,
  validateClinicalFile,
  type PatientDocument,
} from "@/lib/encounters";

interface Props {
  practiceId: string;
  patientId: string;
  /** Show only this encounter's documents and attach uploads to it. */
  encounterId?: string;
  canUpload: boolean;
  timezone: string;
}

/** Private clinical files: listed from patient_documents, opened through audited 60-second links. */
const DocumentsPanel = ({ practiceId, patientId, encounterId, canUpload, timezone }: Props) => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    let query = supabase.from("patient_documents").select("*").eq("patient_id", patientId).order("created_at", { ascending: false });
    if (encounterId) query = query.eq("encounter_id", encounterId);
    const { data } = await query;
    setDocuments(data ?? []);
  }, [patientId, encounterId]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async () => {
    if (!file || !user) return;
    setUploading(true);
    const problem = await uploadClinicalDocument({ practiceId, patientId, encounterId, file, title, userId: user.id });
    setUploading(false);
    if (problem) {
      toast.error(problem);
      return;
    }
    setFile(null);
    setTitle("");
    if (inputRef.current) inputRef.current.value = "";
    toast.success("Document added.");
    void load();
  };

  const open = async (doc: PatientDocument) => {
    if (!(await openClinicalDocument(doc.id))) toast.error("The document couldn't be opened. Please try again.");
  };

  return (
    <div className="space-y-2">
      {documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">No documents.</p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{doc.title || doc.file_name}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(doc.created_at, timezone)} · {formatFileSize(doc.size_bytes)}</span>
                </span>
              </span>
              <Button size="sm" variant="outline" onClick={() => void open(doc)}>Open</Button>
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <div className="grid gap-2 rounded-lg border border-dashed border-border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1">
            <Label htmlFor={`doc-file-${encounterId ?? patientId}`}>File (PDF, JPG or PNG, up to 10 MB)</Label>
            <Input
              id={`doc-file-${encounterId ?? patientId}`}
              ref={inputRef}
              type="file"
              accept={CLINICAL_DOCUMENT_ACCEPT}
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null;
                const problem = chosen ? validateClinicalFile(chosen) : null;
                if (problem) {
                  toast.error(problem);
                  e.target.value = "";
                  setFile(null);
                  return;
                }
                setFile(chosen);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`doc-title-${encounterId ?? patientId}`}>Title (optional)</Label>
            <Input id={`doc-title-${encounterId ?? patientId}`} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. FBC result" />
          </div>
          <Button size="sm" onClick={() => void upload()} disabled={!file || uploading}>
            {uploading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}Upload
          </Button>
        </div>
      )}
    </div>
  );
};

export default DocumentsPanel;
