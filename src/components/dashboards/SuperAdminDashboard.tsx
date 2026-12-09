import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { BadgeCheck, Building2, Clock, Home, LogOut, Shield, Users } from "lucide-react";
import { Link } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import UserManagement from "@/components/admin/UserManagement";
import SubscriptionManagement from "@/components/admin/SubscriptionManagement";
import PaymentsModule from "@/components/admin/PaymentsModule";
import ClaimsMonitoring from "@/components/admin/ClaimsMonitoring";
import DoctorVerifications from "@/components/admin/DoctorVerifications";
import { supabase } from "@/integrations/supabase/client";

type PlatformStats = {
  practices_by_country: { BW?: number; ZA?: number };
  active_staff_memberships: number;
  pending_doctor_verifications: number;
  approved_doctor_verifications: number;
};

const SuperAdminDashboard = () => {
  const { user, signOut } = useAuth();
  const displayName = user?.user_metadata?.first_name || user?.email?.split("@")[0] || "there";
  const [activeTab, setActiveTab] = useState("overview");
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadStats = async () => {
      const { data, error } = await supabase.rpc("platform_stats");
      if (cancelled) return;
      if (error) {
        setStatsError("Platform counts are unavailable. Please refresh and try again.");
        setStats(null);
      } else {
        setStats(data as unknown as PlatformStats);
        setStatsError(null);
      }
      setLoadingStats(false);
    };
    void loadStats();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = (count: number | undefined) => loadingStats ? "…" : stats ? count ?? 0 : "—";
  const statCards = [
    { title: "Practices in Botswana", value: value(stats?.practices_by_country.BW), icon: Building2, color: "text-blue-600 dark:text-blue-400" },
    { title: "Practices in South Africa", value: value(stats?.practices_by_country.ZA), icon: Building2, color: "text-blue-600 dark:text-blue-400" },
    { title: "Active Staff Memberships", value: value(stats?.active_staff_memberships), icon: Users, color: "text-green-600 dark:text-green-400" },
    { title: "Doctors Awaiting Verification", value: value(stats?.pending_doctor_verifications), icon: Clock, color: "text-orange-600 dark:text-orange-400" },
    { title: "Approved Doctors", value: value(stats?.approved_doctor_verifications), icon: BadgeCheck, color: "text-purple-600 dark:text-purple-400" },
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
              <Shield className="h-6 w-6 text-primary-foreground" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-foreground truncate">Super Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground truncate">Welcome back, {displayName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
            <TabsTrigger value="verifications">Verifications</TabsTrigger>
            <TabsTrigger value="users">User Management</TabsTrigger>
            <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="claims">Claims</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {statsError && <p role="alert" className="text-sm text-destructive">{statsError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {statCards.map((stat) => (
                <Card key={stat.title}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                    <stat.icon className={`h-4 w-4 ${stat.color}`} aria-hidden="true" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-foreground">{stat.value}</div>
                    <p className="text-xs text-muted-foreground mt-1">Aggregate platform count</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader><CardTitle>Doctor verifications</CardTitle></CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">Review pending registration checks.</p>
                <Button onClick={() => setActiveTab("verifications")}>Open verifications</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="verifications"><DoctorVerifications /></TabsContent>
          <TabsContent value="users"><UserManagement /></TabsContent>
          <TabsContent value="subscriptions"><SubscriptionManagement /></TabsContent>
          <TabsContent value="payments"><PaymentsModule /></TabsContent>
          <TabsContent value="claims"><ClaimsMonitoring /></TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default SuperAdminDashboard;
