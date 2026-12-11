import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Encounter = Database["public"]["Tables"]["encounters"]["Row"];
export type EncounterListItem = Database["public"]["Functions"]["practice_encounters"]["Returns"][number];
export type Vitals = Database["public"]["Tables"]["encounter_vitals"]["Row"];
export type Allergy = Database["public"]["Tables"]["patient_allergies"]["Row"];
export type Diagnosis = Database["public"]["Tables"]["encounter_diagnoses"]["Row"];
export type EncounterNote = Database["public"]["Tables"]["encounter_notes"]["Row"];
export type PatientDocument = Database["public"]["Tables"]["patient_documents"]["Row"];
export type Prescription = Database["public"]["Tables"]["prescriptions"]["Row"];

/** What encounter_print_details returns. */
export interface PrintDetails {
  practice_name: string;
  practice_legal_name: string | null;
  practice_registration_no: string | null;
  country: "BW" | "ZA";
  timezone: string;
  site_name: string;
  site_address: string | null;
  site_phone: string | null;
  provider_name: string;
  provider_council: string | null;
  provider_registration_number: string | null;
  patient_name: string;
  patient_date_of_birth: string | null;
  patient_sex: string | null;
  patient_id_type: string;
  patient_id_number: string | null;
  opened_at: string;
  signed_at: string | null;
  status: string;
}

export type VitalKey =
  | "systolic"
  | "diastolic"
  | "pulse"
  | "temperature_c"
  | "respiratory_rate"
  | "spo2"
  | "weight_kg"
  | "height_cm"
  | "glucose_mmol";

/** Ranges match the CHECK constraints in 20261211090000-encounters.sql. */
export const VITAL_FIELDS: { key: VitalKey; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: "systolic", label: "Systolic BP", unit: "mmHg", min: 40, max: 300, step: 1 },
  { key: "diastolic", label: "Diastolic BP", unit: "mmHg", min: 20, max: 200, step: 1 },
  { key: "pulse", label: "Pulse", unit: "bpm", min: 20, max: 250, step: 1 },
  { key: "temperature_c", label: "Temperature", unit: "°C", min: 30, max: 45, step: 0.1 },
  { key: "respiratory_rate", label: "Respiratory rate", unit: "/min", min: 4, max: 80, step: 1 },
  { key: "spo2", label: "SpO₂", unit: "%", min: 50, max: 100, step: 1 },
  { key: "weight_kg", label: "Weight", unit: "kg", min: 0.3, max: 400, step: 0.1 },
  { key: "height_cm", label: "Height", unit: "cm", min: 20, max: 250, step: 0.1 },
  { key: "glucose_mmol", label: "Glucose", unit: "mmol/L", min: 0.5, max: 50, step: 0.1 },
];

export type VitalsInput = Partial<Record<VitalKey, string>>;

/** Parse the form; returns the numbers to save or an error message. */
export const parseVitals = (input: VitalsInput): { values: Partial<Record<VitalKey, number>> } | { error: string } => {
  const values: Partial<Record<VitalKey, number>> = {};
  for (const field of VITAL_FIELDS) {
    const raw = (input[field.key] ?? "").trim().replace(",", ".");
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < field.min || value > field.max) {
      return { error: `${field.label} must be between ${field.min} and ${field.max} ${field.unit}.` };
    }
    const integerOnly = field.step === 1;
    if (integerOnly && !Number.isInteger(value)) return { error: `${field.label} must be a whole number.` };
    values[field.key] = integerOnly ? value : Math.round(value * 10) / 10;
  }
  if (Object.keys(values).length === 0) return { error: "Enter at least one measurement." };
  if ((values.systolic === undefined) !== (values.diastolic === undefined)) {
    return { error: "Enter both systolic and diastolic blood pressure." };
  }
  if (values.systolic !== undefined && values.diastolic !== undefined && values.systolic <= values.diastolic) {
    return { error: "Systolic pressure must be higher than diastolic." };
  }
  return { values };
};

/** Body-mass index to one decimal, or null without both measurements. */
export const bmi = (weightKg: number | null | undefined, heightCm: number | null | undefined) => {
  if (!weightKg || !heightCm) return null;
  const metres = heightCm / 100;
  return Math.round((weightKg / (metres * metres)) * 10) / 10;
};

/** One-line summary, e.g. "BP 128/82 · Pulse 76 · Temp 37.1 °C". */
export const summariseVitals = (v: Partial<Record<VitalKey, number | null>>) => {
  const parts: string[] = [];
  if (v.systolic && v.diastolic) parts.push(`BP ${v.systolic}/${v.diastolic}`);
  if (v.pulse) parts.push(`Pulse ${v.pulse}`);
  if (v.temperature_c) parts.push(`Temp ${v.temperature_c} °C`);
  if (v.respiratory_rate) parts.push(`RR ${v.respiratory_rate}`);
  if (v.spo2) parts.push(`SpO₂ ${v.spo2}%`);
  if (v.weight_kg) parts.push(`${v.weight_kg} kg`);
  if (v.height_cm) parts.push(`${v.height_cm} cm`);
  const index = bmi(v.weight_kg, v.height_cm);
  if (index) parts.push(`BMI ${index}`);
  if (v.glucose_mmol) parts.push(`Glucose ${v.glucose_mmol} mmol/L`);
  return parts.join(" · ");
};

export const ALLERGY_SEVERITY_LABELS: Record<string, string> = {
  mild: "Mild",
  moderate: "Moderate",
  severe: "Severe",
};

// Documents -------------------------------------------------------------------------

export const CLINICAL_DOCUMENT_BUCKET = "clinical-documents";
export const CLINICAL_DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const CLINICAL_DOCUMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
export const CLINICAL_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export const validateClinicalFile = (file: File): string | null => {
  if (!CLINICAL_DOCUMENT_TYPES.includes(file.type)) return "Please choose a PDF, JPG or PNG file.";
  if (file.size === 0) return "The file is empty.";
  if (file.size > CLINICAL_DOCUMENT_MAX_BYTES) return "The file is too large. The limit is 10 MB.";
  return null;
};

const EXTENSIONS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

/** Storage policies only allow "<practice>/<patient>/..."; the file name is random so it reveals nothing. */
export const buildClinicalDocumentPath = (practiceId: string, patientId: string, file: File, id: string = crypto.randomUUID()) =>
  `${practiceId}/${patientId}/${id}.${EXTENSIONS[file.type] ?? "bin"}`;

/** Upload the file, then record it. Returns an error message or null. */
export const uploadClinicalDocument = async (opts: {
  practiceId: string;
  patientId: string;
  encounterId?: string | null;
  file: File;
  title?: string;
  userId: string;
}): Promise<string | null> => {
  const problem = validateClinicalFile(opts.file);
  if (problem) return problem;
  const path = buildClinicalDocumentPath(opts.practiceId, opts.patientId, opts.file);
  const upload = await supabase.storage.from(CLINICAL_DOCUMENT_BUCKET).upload(path, opts.file, {
    contentType: opts.file.type,
    upsert: false,
  });
  if (upload.error) return "The file couldn't be uploaded. Check your connection and try again.";
  const { error } = await supabase.from("patient_documents").insert({
    practice_id: opts.practiceId,
    patient_id: opts.patientId,
    encounter_id: opts.encounterId ?? null,
    storage_path: path,
    file_name: opts.file.name.slice(-255) || "document",
    content_type: opts.file.type,
    size_bytes: opts.file.size,
    title: opts.title?.trim() || null,
    uploaded_by: opts.userId,
  });
  if (error) return "The file was uploaded but couldn't be added to the record. Please try again.";
  return null;
};

/**
 * Records the view in the audit log, then opens the file through a link that
 * expires after 60 seconds. The tab opens before the await so popup blockers allow it.
 */
export const openClinicalDocument = async (documentId: string): Promise<boolean> => {
  const tab = window.open("", "_blank");
  const { data: path, error } = await supabase.rpc("log_document_view", { _document_id: documentId });
  const signed = !error && path
    ? await supabase.storage.from(CLINICAL_DOCUMENT_BUCKET).createSignedUrl(path, 60)
    : null;
  const url = signed?.data?.signedUrl;
  if (!url) {
    tab?.close();
    return false;
  }
  if (tab) {
    tab.opener = null;
    tab.location.href = url;
  } else {
    window.location.assign(url);
  }
  return true;
};

/** Diagnosis rows returned by my_signed_encounters / used on prints. */
export interface DiagnosisSummary {
  code: string;
  description: string;
  is_primary: boolean;
}
