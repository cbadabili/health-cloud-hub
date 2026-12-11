import type { Database, Json } from "@/integrations/database.types";

export interface PracticeLocation {
  siteId: string;
  siteName: string;
  address: string | null;
}

type PracticeRow = Database["public"]["Functions"]["list_patient_practices"]["Returns"][number];
export type PatientPractice = Omit<PracticeRow, "locations"> & { locations: PracticeLocation[] };

const parseLocations = (value: Json): PracticeLocation[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const location = item as Record<string, Json>;
    if (typeof location.site_id !== "string" || typeof location.site_name !== "string") return [];
    return [{
      siteId: location.site_id,
      siteName: location.site_name,
      address: typeof location.address === "string" && location.address.trim() ? location.address : null,
    }];
  });
};

export const normalisePatientPractice = (practice: PracticeRow): PatientPractice => ({
  ...practice,
  locations: parseLocations(practice.locations),
});

export const filterPatientPractices = (practices: PatientPractice[], query: string): PatientPractice[] => {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return practices;
  return practices.filter((practice) => [
    practice.practice_name,
    practice.country,
    ...practice.locations.flatMap((location) => [location.siteName, location.address ?? ""]),
  ].some((value) => value.toLocaleLowerCase().includes(needle)));
};

export interface FirstVisitDetails {
  concern: string;
  started: string;
  additional: string;
}

/** One visit reason for booking; the patient can organise it with AI after booking. */
export const buildFirstVisitReason = ({ concern, started, additional }: FirstVisitDetails): string => [
  `Main concern: ${concern.trim()}`,
  started.trim() ? `When it started: ${started.trim()}` : "",
  additional.trim() ? `Medicines, allergies or questions: ${additional.trim()}` : "",
].filter(Boolean).join("\n");

export const firstVisitError = (details: FirstVisitDetails): string | null => {
  if (details.concern.trim().length < 10) return "Describe your main concern in at least 10 characters.";
  if (buildFirstVisitReason(details).length > 1000) return "Shorten your visit details to 1,000 characters or fewer.";
  return null;
};
