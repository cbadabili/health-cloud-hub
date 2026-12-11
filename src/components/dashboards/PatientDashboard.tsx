import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { Calendar, ClipboardList, Clock, FileText, Pill, DollarSign, User, Home, LogOut, Video } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import AppointmentBooking from "@/components/patient/AppointmentBooking";
import MedicalRecords from "@/components/patient/MedicalRecords";
import PaymentHistory from "@/components/patient/PaymentHistory";
import TelehealthAccess from "@/components/patient/TelehealthAccess";
import PreVisitSummaryBuilder from "@/components/patient/PreVisitSummaryBuilder";
import { supabase } from "@/integrations/db";
import type { Database } from "@/integrations/database.types";
import { formatDate, formatTime } from "@/lib/locale";
import { doctorName, myPortalPatientIds } from "@/lib/booking";

type BookableProvider = Database["public"]["Functions"]["list_bookable_providers"]["Returns"][number];
type PortalProvider = Database["public"]["Functions"]["my_portal_provider_details"]["Returns"][number];
type ProviderDetails = Pick<BookableProvider, "provider_id" | "display_name" | "practice_name" | "timezone">;
type UpcomingAppointment = Pick<
  Database["public"]["Tables"]["appointments"]["Row"],
  "id" | "provider_id" | "appointment_date" | "appointment_type" | "reason_for_visit" | "status"
>;

const PATIENT_TABS = ["overview", "appointments", "records", "payments", "visit-prep", "telehealth"];

const PatientDashboard = () => {
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const displayName = user?.user_metadata?.first_name || user?.email?.split("@")[0] || "there";
  const requestedTab = searchParams.get("tab") ?? "overview";
  const [activeTab, setActiveTab] = useState(PATIENT_TABS.includes(requestedTab) ? requestedTab : "overview");
  const [appointments, setAppointments] = useState<UpcomingAppointment[]>([]);
  const [providers, setProviders] = useState<ProviderDetails[]>([]);
  const [activePrescriptionCount, setActivePrescriptionCount] = useState<number | null>(null);
  const [unpaidInvoiceCount, setUnpaidInvoiceCount] = useState<number | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  useEffect(() => {
    if (PATIENT_TABS.includes(requestedTab)) setActiveTab(requestedTab);
  }, [requestedTab]);

  useEffect(() => {
    let cancelled = false;

    const loadOverview = async () => {
      if (activeTab !== "overview") return;
      setLoadingOverview(true);
      setOverviewError(null);

      if (!user) {
        setAppointments([]);
        setProviders([]);
        setActivePrescriptionCount(0);
        setUnpaidInvoiceCount(0);
        setLoadingOverview(false);
        return;
      }

      const patientIds = await myPortalPatientIds(user.id);
      if (cancelled) return;
      if (patientIds.length === 0) {
        setAppointments([]);
        setProviders([]);
        setActivePrescriptionCount(0);
        setUnpaidInvoiceCount(0);
        setLoadingOverview(false);
        return;
      }

      const [providerResult, portalProviderResult, appointmentResult, prescriptionResult, invoiceResult] = await Promise.all([
        supabase.rpc("list_bookable_providers"),
        supabase.rpc("my_portal_provider_details"),
        supabase
          .from("appointments")
          .select("id, provider_id, appointment_date, appointment_type, reason_for_visit, status")
          .in("patient_id", patientIds)
          .in("status", ["booked", "checked_in", "in_room"])
          .gte("appointment_date", new Date().toISOString())
          .order("appointment_date", { ascending: true }),
        supabase
          .from("prescriptions")
          .select("id", { count: "exact", head: true })
          .in("patient_id", patientIds)
          .eq("status", "active"),
        supabase
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .in("patient_id", patientIds)
          .in("status", ["issued", "part_paid"]),
      ]);

      if (cancelled) return;
      const failed = providerResult.error || portalProviderResult.error || appointmentResult.error || prescriptionResult.error || invoiceResult.error;
      if (failed) {
        setOverviewError("Could not load your overview. Please refresh and try again.");
        setAppointments([]);
        setProviders([]);
        setActivePrescriptionCount(null);
        setUnpaidInvoiceCount(null);
      } else {
        const providerDetails = new Map<string, ProviderDetails>();
        for (const provider of portalProviderResult.data ?? []) providerDetails.set(provider.provider_id, provider);
        for (const provider of providerResult.data ?? []) providerDetails.set(provider.provider_id, provider);
        setProviders([...providerDetails.values()]);
        setAppointments(appointmentResult.data ?? []);
        setActivePrescriptionCount(prescriptionResult.count ?? 0);
        setUnpaidInvoiceCount(invoiceResult.count ?? 0);
      }
      setLoadingOverview(false);
    };

    void loadOverview();
    return () => {
      cancelled = true;
    };
  }, [user, activeTab]);

  const providersById = new Map(providers.map((provider) => [provider.provider_id, provider]));
  const nextAppointment = appointments[0];
  const nextProvider = nextAppointment ? providersById.get(nextAppointment.provider_id) : undefined;

  const stats = [
    {
      title: "Next Appointment",
      value: loadingOverview ? "…" : nextAppointment && nextProvider
        ? formatDate(nextAppointment.appointment_date, nextProvider.timezone)
        : "—",
      subtitle: overviewError
        ? "Appointment details are currently unavailable."
        : loadingOverview
        ? "Loading your appointments"
        : nextAppointment && nextProvider
          ? `${doctorName(nextProvider.display_name)} · ${formatTime(nextAppointment.appointment_date, nextProvider.timezone)}`
          : nextAppointment
            ? "Appointment details unavailable. Contact your practice."
            : "No appointments yet. Book one to plan your next visit.",
      icon: Calendar,
      color: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Active Prescriptions",
      value: loadingOverview ? "…" : activePrescriptionCount ?? "—",
      subtitle: overviewError ? "Prescription count unavailable." : loadingOverview ? "Loading your prescriptions" : activePrescriptionCount === 0
        ? "No active prescriptions. Ask your practice if you need one."
        : "Prescriptions currently marked active",
      icon: Pill,
      color: "text-green-600 dark:text-green-400",
    },
    {
      title: "Unpaid Invoices",
      value: loadingOverview ? "…" : unpaidInvoiceCount ?? "—",
      subtitle: overviewError ? "Invoice count unavailable." : loadingOverview ? "Loading your invoices" : unpaidInvoiceCount === 0
        ? "No unpaid invoices. You are up to date."
        : "Invoices still to pay",
      icon: DollarSign,
      color: "text-orange-600 dark:text-orange-400",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border">
        <div className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="p-2 bg-gradient-primary rounded-lg hover:opacity-80 transition-opacity shrink-0"
              aria-label="Go to home page"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <User className="h-6 w-6 text-primary-foreground" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-foreground truncate">Patient Portal</h1>
              <p className="text-sm text-muted-foreground truncate">Welcome back, {displayName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => setActiveTab("telehealth")} aria-label="Telehealth">
              <Video className="h-4 w-4 sm:mr-2" aria-hidden="true" />
              <span className="hidden sm:inline">Telehealth</span>
            </Button>
            <ThemeToggle />
            <Button variant="outline" size="sm" className="hidden sm:inline-flex" asChild>
              <Link to="/" aria-label="Home">
                <Home className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Home</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={signOut} aria-label="Sign out">
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex w-full justify-start overflow-x-auto mb-6 md:grid md:grid-cols-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="appointments">Appointments</TabsTrigger>
            <TabsTrigger value="records">Medical Records</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="visit-prep">Visit Prep</TabsTrigger>
            <TabsTrigger value="telehealth">Telehealth</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {overviewError && <p role="alert" className="text-sm text-destructive">{overviewError}</p>}
            {!loadingOverview && !overviewError && appointments.length === 0 && (
              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-semibold text-foreground">Ready for your first visit?</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Choose a practice, tell us what you need and book your first appointment in one guided flow.</p>
                  </div>
                  <Button asChild className="shrink-0"><Link to="/patient/onboarding">Set up my first visit</Link></Button>
                </CardContent>
              </Card>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {stats.map((stat) => (
                <Card key={stat.title}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                    <stat.icon className={`h-4 w-4 ${stat.color}`} aria-hidden="true" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-foreground">{stat.value}</div>
                    <p className="text-xs text-muted-foreground mt-1">{stat.subtitle}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                    Upcoming Appointments
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingOverview ? (
                    <p className="text-sm text-muted-foreground">Loading your appointments…</p>
                  ) : overviewError ? (
                    <p className="text-sm text-muted-foreground">Appointment details are currently unavailable.</p>
                  ) : appointments.length > 0 ? (
                    <div className="space-y-3">
                      {appointments.slice(0, 3).map((appointment) => {
                        const provider = providersById.get(appointment.provider_id);
                        return (
                          <div key={appointment.id} className="flex items-center justify-between gap-3 p-3 border border-border rounded-lg">
                            <div className="min-w-0">
                              <p className="font-medium text-foreground truncate">
                                {provider ? doctorName(provider.display_name) : "Your practice"}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {provider ? provider.practice_name : "Contact your practice for appointment details"}
                              </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {appointment.status === "checked_in" ? "Checked in" : appointment.status === "in_room" ? "With your clinician" : "Booked"}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                              {provider ? (
                                <>
                                  <p className="text-sm font-medium text-foreground">
                                    {formatDate(appointment.appointment_date, provider.timezone)}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {formatTime(appointment.appointment_date, provider.timezone)}
                                  </p>
                                </>
                              ) : <p className="text-sm text-muted-foreground">Time unavailable</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No appointments yet. Book one to see your next visit here.
                    </p>
                  )}
                  <Button
                    className="w-full mt-4"
                    variant="outline"
                    onClick={() => setActiveTab("appointments")}
                  >
                    Book an appointment
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>Quick Actions</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <Button className="h-20 flex flex-col gap-2" variant="outline" onClick={() => setActiveTab("appointments")}>
                      <Calendar className="h-6 w-6" aria-hidden="true" />
                      Book Appointment
                    </Button>
                    <Button className="h-20 flex flex-col gap-2" variant="outline" onClick={() => setActiveTab("records")}>
                      <FileText className="h-6 w-6" aria-hidden="true" />
                      View Records
                    </Button>
                    <Button className="h-20 flex flex-col gap-2" variant="outline" onClick={() => setActiveTab("records")}>
                      <Pill className="h-6 w-6" aria-hidden="true" />
                      Prescriptions
                    </Button>
                    <Button className="h-20 flex flex-col gap-2" variant="outline" onClick={() => setActiveTab("payments")}>
                      <DollarSign className="h-6 w-6" aria-hidden="true" />
                      Pay Bills
                    </Button>
                    <Button className="h-20 flex flex-col gap-2" variant="outline" onClick={() => setActiveTab("visit-prep")}>
                      <ClipboardList className="h-6 w-6" aria-hidden="true" />
                      Prepare for Visit
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="appointments"><AppointmentBooking /></TabsContent>
          <TabsContent value="records"><MedicalRecords /></TabsContent>
          <TabsContent value="payments"><PaymentHistory /></TabsContent>
          <TabsContent value="visit-prep"><PreVisitSummaryBuilder onBookAppointment={() => setActiveTab("appointments")} /></TabsContent>
          <TabsContent value="telehealth"><TelehealthAccess /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default PatientDashboard;
