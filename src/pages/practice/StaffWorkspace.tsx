import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, CalendarDays, ClipboardList, Home, Receipt, FileText, ListChecks, LogOut, Pill, Settings, Stethoscope, Users, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ThemeToggle from "@/components/ThemeToggle";
import StaffMfaGate from "@/components/mfa/StaffMfaGate";
import PatientRegistry from "@/components/practice/PatientRegistry";
import StaffAdmin from "@/components/practice/admin/StaffAdmin";
import SitesAdmin from "@/components/practice/admin/SitesAdmin";
import PracticeSettings from "@/components/practice/admin/PracticeSettings";
import AuditLog from "@/components/practice/admin/AuditLog";
import AvailabilityAdmin from "@/components/practice/admin/AvailabilityAdmin";
import Diary from "@/components/practice/Diary";
import TodayQueue from "@/components/practice/TodayQueue";
import EncounterList from "@/components/practice/encounters/EncounterList";
import BillingWorkspace from "@/components/practice/billing/BillingWorkspace";
import { BILLING_ROLES } from "@/lib/billing";
import AppointmentScheduler from "@/components/doctor/AppointmentScheduler";
import PatientRecords from "@/components/doctor/PatientRecords";
import PrescriptionManager from "@/components/doctor/PrescriptionManager";
import TelehealthSession from "@/components/doctor/TelehealthSession";
import { useAuth } from "@/hooks/useAuth";
import { usePractice } from "@/hooks/usePractice";
import { COUNTRIES } from "@/lib/locale";
import { FRONT_DESK_ROLES, ROLE_LABELS } from "@/lib/practice";

/** The staff app: one practice at a time, tabs shown by role. */
const StaffWorkspace = () => {
  const { signOut } = useAuth();
  const { practices, current, setCurrentId, refresh, hasRole } = usePractice();

  const tabs = useMemo(() => {
    const t: { id: string; label: string; icon: typeof Users }[] = [{ id: "patients", label: "Patients", icon: Users }];
    if (hasRole(...FRONT_DESK_ROLES)) {
      t.push(
        { id: "diary", label: "Diary", icon: CalendarDays },
        { id: "today", label: "Today", icon: ListChecks },
      );
    }
    // Clinicians use their own records; nurses without a provider can read the
    // practice's clinical records through the existing RLS policies.
    if (current?.provider_id || current?.roles.includes("nurse")) {
      t.push({ id: "consultations", label: "Consultations", icon: ClipboardList });
    }
    if (current?.provider_id) {
      t.push(
        { id: "appointments", label: "My appointments", icon: Calendar },
        { id: "records", label: "Earlier notes", icon: FileText },
        { id: "prescriptions", label: "Prescriptions", icon: Pill },
        { id: "telehealth", label: "Telehealth", icon: Video },
      );
    } else if (current?.roles.includes("nurse")) {
      t.push(
        { id: "records", label: "Earlier notes", icon: FileText },
        { id: "prescriptions", label: "Prescriptions", icon: Pill },
      );
    }
    if (hasRole(...BILLING_ROLES)) {
      t.push({ id: "billing", label: "Billing", icon: Receipt });
    }
    if (hasRole("owner", "manager")) {
      t.push(
        { id: "staff", label: "Staff", icon: Users },
        { id: "sites", label: "Sites & rooms", icon: Settings },
        { id: "availability", label: "Availability", icon: Calendar },
        { id: "settings", label: "Settings", icon: Settings },
        { id: "audit", label: "Audit log", icon: FileText },
      );
    }
    return t;
  }, [current?.provider_id, current?.roles, hasRole]);

  const [tab, setTab] = useState("patients");
  // Switching practice can remove tabs; fall back to Patients.
  useEffect(() => {
    if (!tabs.some((t) => t.id === tab)) setTab("patients");
  }, [tabs, tab]);

  if (!current) return null;

  return (
    <StaffMfaGate key={current.practice_id} required={current.require_mfa} onVerified={refresh}>
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" className="shrink-0 rounded-lg bg-gradient-primary p-2 hover:opacity-80" aria-label="Go to home page">
                <Stethoscope className="h-6 w-6 text-primary-foreground" />
              </Link>
              <div className="min-w-0">
                {practices.length > 1 ? (
                  <Select value={current.practice_id} onValueChange={setCurrentId}>
                    <SelectTrigger className="h-8 w-auto max-w-[16rem] border-none px-0 text-base font-semibold shadow-none focus:ring-0" aria-label="Switch practice">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {practices.map((p) => (
                        <SelectItem key={p.practice_id} value={p.practice_id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <h1 className="truncate text-base font-semibold">{current.name}</h1>
                )}
                <p className="truncate text-xs text-muted-foreground">
                  {current.roles.map((r) => ROLE_LABELS[r]).join(", ")} · {COUNTRIES[current.country].name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to="/" aria-label="Go to home page">
                  <Home className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                  <span className="hidden sm:inline">Home</span>
                </Link>
              </Button>
              <ThemeToggle />
              <Button variant="outline" size="sm" onClick={signOut} aria-label="Sign out">
                <LogOut className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6">
          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <TabsList className="w-max">
                {tabs.map(({ id, label, icon: Icon }) => (
                  <TabsTrigger key={id} value={id} className="gap-2">
                    <Icon className="h-4 w-4" />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="patients">
              <PatientRegistry />
            </TabsContent>
            {hasRole(...FRONT_DESK_ROLES) && (
              <>
                <TabsContent value="diary"><Diary /></TabsContent>
                <TabsContent value="today"><TodayQueue /></TabsContent>
              </>
            )}
            {hasRole(...BILLING_ROLES) && (
              <TabsContent value="billing"><BillingWorkspace /></TabsContent>
            )}
            {(current.provider_id || current.roles.includes("nurse")) && (
              <>
                <TabsContent value="consultations">
                  <EncounterList />
                </TabsContent>
                {current.provider_id && (
                  <TabsContent value="appointments">
                    <AppointmentScheduler onOpenDiary={() => setTab("diary")} />
                  </TabsContent>
                )}
                <TabsContent value="records">
                  <PatientRecords />
                </TabsContent>
                <TabsContent value="prescriptions">
                  <PrescriptionManager />
                </TabsContent>
                {current.provider_id && (
                  <TabsContent value="telehealth">
                    <TelehealthSession />
                  </TabsContent>
                )}
              </>
            )}
            {hasRole("owner", "manager") && (
              <>
                <TabsContent value="staff">
                  <StaffAdmin />
                </TabsContent>
                <TabsContent value="sites">
                  <SitesAdmin />
                </TabsContent>
                <TabsContent value="availability"><AvailabilityAdmin /></TabsContent>
                <TabsContent value="settings">
                  <PracticeSettings />
                </TabsContent>
                <TabsContent value="audit">
                  <AuditLog />
                </TabsContent>
              </>
            )}
          </Tabs>
        </main>
      </div>
    </StaffMfaGate>
  );
};

export default StaffWorkspace;
