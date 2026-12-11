export interface PreVisitSummary {
  chief_concern: string;
  symptoms: string[];
  duration: string;
  severity: string;
  relevant_history: string;
  current_medications: string;
  allergies: string;
  questions: string[];
  additional_notes: string;
}

export const EMPTY_PRE_VISIT_SUMMARY: PreVisitSummary = {
  chief_concern: "",
  symptoms: [],
  duration: "",
  severity: "",
  relevant_history: "",
  current_medications: "",
  allergies: "",
  questions: [],
  additional_notes: "",
};

const text = (value: unknown) => typeof value === "string" ? value : "";
const textList = (value: unknown) => Array.isArray(value)
  ? value.filter((item): item is string => typeof item === "string")
  : [];

/** Treat database and model data as untrusted and keep only the agreed fields. */
export const parsePreVisitSummary = (value: unknown): PreVisitSummary | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.chief_concern !== "string") return null;
  return {
    chief_concern: text(candidate.chief_concern),
    symptoms: textList(candidate.symptoms),
    duration: text(candidate.duration),
    severity: text(candidate.severity),
    relevant_history: text(candidate.relevant_history),
    current_medications: text(candidate.current_medications),
    allergies: text(candidate.allergies),
    questions: textList(candidate.questions),
    additional_notes: text(candidate.additional_notes),
  };
};

export const linesToList = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);
export const listToLines = (value: string[]) => value.join("\n");

/** A patient must have something concrete to review before either save action. */
export const canSavePreVisitSummary = (concerns: string, summary: PreVisitSummary | null) =>
  concerns.trim().length >= 10 && concerns.trim().length <= 4000 && !!summary?.chief_concern.trim();
