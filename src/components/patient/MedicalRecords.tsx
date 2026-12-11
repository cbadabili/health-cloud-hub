import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Pill, Activity, Calendar, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { formatDate } from "@/lib/locale";
import { doctorName, myPortalPatientIds } from "@/lib/booking";

type SignedEncounter = Database["public"]["Functions"]["my_signed_encounters"]["Returns"][number];
type PortalDiagnosis = { code: string; description: string; is_primary: boolean };
type PortalPrescription = { medication_name: string; dosage: string; frequency: string; duration: string; instructions: string | null; status: string };
const asList = <T,>(value: Json): T[] => (Array.isArray(value) ? (value as unknown as T[]) : []);

type PortalProvider = Database["public"]["Functions"]["my_portal_provider_details"]["Returns"][number];
type MedicalRecord = Pick<
  Database["public"]["Tables"]["medical_records"]["Row"],
  "id" | "provider_id" | "created_at" | "diagnosis" | "consultation_notes" | "treatment_plan" | "vital_signs"
>;
type Prescription = Pick<
  Database["public"]["Tables"]["prescriptions"]["Row"],
  "id" | "provider_id" | "created_at" | "medication_name" | "dosage" | "frequency" | "duration" | "instructions" | "status"
>;

const describeVitals = (vitals: Json | null) => {
  if (!vitals || typeof vitals !== "object" || Array.isArray(vitals)) return null;
  return Object.entries(vitals).filter(([, value]) => value !== null && value !== "");
};

const MedicalRecords = () => {
  const { user } = useAuth();
  const [selectedRecord, setSelectedRecord] = useState<string | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [providers, setProviders] = useState<PortalProvider[]>([]);
  const [encounters, setEncounters] = useState<SignedEncounter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadRecords = async () => {
      setLoading(true);
      setError(null);
      if (!user) {
        setMedicalRecords([]);
        setPrescriptions([]);
        setProviders([]);
        setLoading(false);
        return;
      }

      const patientIds = await myPortalPatientIds(user.id);
      if (cancelled) return;
      if (patientIds.length === 0) {
        setMedicalRecords([]);
        setPrescriptions([]);
        setProviders([]);
        setLoading(false);
        return;
      }

      const [recordResult, prescriptionResult, providerResult, encounterResult] = await Promise.all([
        supabase
          .from("medical_records")
          .select("id, provider_id, created_at, diagnosis, consultation_notes, treatment_plan, vital_signs")
          .in("patient_id", patientIds)
          .order("created_at", { ascending: false }),
        supabase
          .from("prescriptions")
          .select("id, provider_id, created_at, medication_name, dosage, frequency, duration, instructions, status")
          .in("patient_id", patientIds)
          .order("created_at", { ascending: false }),
        supabase.rpc("my_portal_provider_details"),
        supabase.rpc("my_signed_encounters"),
      ]);

      if (cancelled) return;
      setEncounters(encounterResult.data ?? []);
      if (recordResult.error || prescriptionResult.error || providerResult.error || encounterResult.error) {
        setError("Could not load your records. Please refresh and try again.");
        setMedicalRecords([]);
        setPrescriptions([]);
        setProviders([]);
      } else {
        setMedicalRecords(recordResult.data ?? []);
        setPrescriptions(prescriptionResult.data ?? []);
        setProviders(providerResult.data ?? []);
      }
      setLoading(false);
    };

    void loadRecords();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const providersById = new Map(providers.map((provider) => [provider.provider_id, provider]));

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Tabs defaultValue="records" className="w-full">
        <TabsList className="flex w-full md:grid md:grid-cols-4">
          <TabsTrigger value="records">Visit Records</TabsTrigger>
          <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
          <TabsTrigger value="summary">Health Summary</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="records" className="space-y-4">
          {encounters.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                  Consultations
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {encounters.map((encounter) => {
                  const diagnoses = asList<PortalDiagnosis>(encounter.diagnoses);
                  const medicines = asList<PortalPrescription>(encounter.prescriptions);
                  return (
                    <article key={encounter.id} className="space-y-2 rounded-lg border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-semibold">{formatDate(encounter.opened_at, encounter.timezone)}</h4>
                        <span className="text-sm text-muted-foreground">{doctorName(encounter.provider_name)} · {encounter.practice_name}</span>
                      </div>
                      {encounter.reason && <p className="text-sm"><span className="font-medium">Reason:</span> {encounter.reason}</p>}
                      {diagnoses.length > 0 && (
                        <p className="text-sm">
                          <span className="font-medium">Diagnosis:</span>{" "}
                          {diagnoses.map((d) => d.description || d.code).join("; ")}
                        </p>
                      )}
                      {encounter.treatment_plan && (
                        <p className="whitespace-pre-wrap text-sm"><span className="font-medium">Plan:</span> {encounter.treatment_plan}</p>
                      )}
                      {medicines.length > 0 && (
                        <ul className="list-inside list-disc text-sm text-muted-foreground">
                          {medicines.map((m, i) => (
                            <li key={i} className={m.status === "cancelled" ? "line-through" : undefined}>
                              {m.medication_name} {m.dosage} · {m.frequency} · {m.duration}
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  );
                })}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" aria-hidden="true" />
                Medical Visit Records
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading your medical records…</p>
              ) : medicalRecords.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {encounters.length > 0
                    ? "No earlier records."
                    : "No medical records are available in this portal yet. Ask your practice if you expected to see a record."}
                </p>
              ) : (
                <div className="space-y-4">
                  {medicalRecords.map((record) => {
                    const provider = providersById.get(record.provider_id);
                    const isExpanded = selectedRecord === record.id;
                    const vitals = describeVitals(record.vital_signs);

                    return (
                      <article key={record.id} className="border border-border rounded-lg p-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-semibold truncate">{record.diagnosis || "Clinical note"}</h4>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" aria-hidden="true" />
                                  {provider ? formatDate(record.created_at, provider.timezone) : "Date unavailable"}
                                </span>
                                <span className="flex items-center gap-1">
                                  <User className="h-3 w-3" aria-hidden="true" />
                                  {provider ? doctorName(provider.display_name) : "Your practice"}
                                </span>
                              </div>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-expanded={isExpanded}
                            onClick={() => setSelectedRecord(isExpanded ? null : record.id)}
                          >
                            {isExpanded ? "Hide details" : "View details"}
                          </Button>
                        </div>

                        {isExpanded && (
                          <div className="mt-4 space-y-4 border-t border-border pt-4">
                            {record.consultation_notes && (
                              <div>
                                <h5 className="font-medium mb-1">Clinical notes</h5>
                                <p className="text-sm whitespace-pre-wrap">{record.consultation_notes}</p>
                              </div>
                            )}
                            {record.treatment_plan && (
                              <div>
                                <h5 className="font-medium mb-1">Treatment plan</h5>
                                <p className="text-sm whitespace-pre-wrap">{record.treatment_plan}</p>
                              </div>
                            )}
                            {vitals && vitals.length > 0 && (
                              <div>
                                <h5 className="font-medium mb-1">Vital signs</h5>
                                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                                  {vitals.map(([name, value]) => (
                                    <div key={name} className="flex gap-2">
                                      <dt className="font-medium">{name.replace(/_/g, " ")}:</dt>
                                      <dd>{typeof value === "string" || typeof value === "number" ? value : JSON.stringify(value)}</dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            )}
                            {!record.consultation_notes && !record.treatment_plan && (!vitals || vitals.length === 0) && (
                              <p className="text-sm text-muted-foreground">No additional details were added to this record.</p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prescriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Pill className="h-5 w-5" aria-hidden="true" />
                Prescriptions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading your prescriptions…</p>
              ) : prescriptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No prescriptions are available in this portal yet. Ask your practice if you expected one.
                </p>
              ) : (
                <div className="space-y-3">
                  {prescriptions.map((prescription) => {
                    const provider = providersById.get(prescription.provider_id);
                    return (
                      <article key={prescription.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-border rounded-lg">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 bg-green-100 dark:bg-green-500/15 rounded-lg shrink-0">
                            <Pill className="h-4 w-4 text-green-700 dark:text-green-300" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-semibold truncate">{prescription.medication_name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {prescription.dosage} · {prescription.frequency} · {prescription.duration}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {provider ? `Prescribed by ${doctorName(provider.display_name)} on ${formatDate(prescription.created_at, provider.timezone)}` : "Prescription date or provider details unavailable"}
                            </p>
                            {prescription.instructions && (
                              <p className="text-sm text-muted-foreground mt-1">{prescription.instructions}</p>
                            )}
                          </div>
                        </div>
                        <Badge variant={prescription.status === "active" ? "default" : "secondary"}>
                          {prescription.status}
                        </Badge>
                      </article>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" aria-hidden="true" />
                Health Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Allergy information is not available in the portal yet. Ask your practice about your allergies and other health summary details.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" aria-hidden="true" />
                Medical Documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Documents are not available in the portal yet. Ask your practice for copies of your medical documents.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MedicalRecords;
