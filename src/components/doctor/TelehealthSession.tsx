import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Video, Clock, RefreshCw } from "lucide-react";
import DeviceCheck from "@/components/telehealth/DeviceCheck";
import VideoComingSoon from "@/components/telehealth/VideoComingSoon";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/errors";
import { usePractice } from "@/hooks/usePractice";
import { dateKeyIn, formatDate, formatTime, todayIn } from "@/lib/locale";
import { fetchPatientContacts, type PatientContact } from "@/lib/doctorPatients";
import { useToast } from "@/hooks/use-toast";

const STATUS_LABELS: Record<string, string> = {
  booked: "Booked",
  checked_in: "Checked in",
  in_room: "In room",
  no_show: "No show",
  cancelled: "Cancelled",
  completed: "Completed",
};

interface TelehealthAppointment {
  id: string;
  patient_id: string;
  appointment_date: string;
  appointment_type: string;
  status: string;
  reason_for_visit: string | null;
  profiles?: {
    first_name: string | null;
    last_name: string | null;
    email: string;
  };
}

const TelehealthSession = () => {
  const { current } = usePractice();
  const providerId = current?.provider_id ?? null;
  const tz = current?.timezone ?? "Africa/Gaborone";
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<TelehealthAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchTelehealthAppointments = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('provider_id', providerId ?? '')
        .ilike('appointment_type', '%telehealth%')
        .order('appointment_date', { ascending: true });

      if (error) throw error;

      // Fetch patient profiles separately
      const patientIds = [...new Set(data?.map(apt => apt.patient_id) || [])];
      let profiles: PatientContact[] = [];
      
      if (patientIds.length > 0) {
        profiles = await fetchPatientContacts(patientIds);
      }
      
      const appointmentsWithProfiles = data?.map(apt => ({
        ...apt,
        profiles: profiles.find(p => p.id === apt.patient_id)
      })) || [];
      
      setAppointments(appointmentsWithProfiles);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast({
        variant: "destructive",
        title: "Error fetching telehealth appointments",
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }, [providerId, toast]);

  useEffect(() => {
    if (providerId) {
      void fetchTelehealthAppointments();
    }
  }, [providerId, fetchTelehealthAppointments]);

  const todayAppointments = appointments.filter(apt =>
    dateKeyIn(apt.appointment_date, tz) === todayIn(tz) && !["cancelled", "no_show"].includes(apt.status),
  );

  const upcomingAppointments = appointments.filter(apt =>
    new Date(apt.appointment_date) > new Date() && ["booked", "checked_in", "in_room"].includes(apt.status),
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center">Loading telehealth sessions...</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Telehealth appointments</h2>
          <p className="text-sm text-muted-foreground">Review sessions and check your devices before consulting.</p>
        </div>
        <Button variant="outline" onClick={() => void fetchTelehealthAppointments()} disabled={loading}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Refresh
        </Button>
      </div>
      {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}

      <VideoComingSoon audience="doctor" />

      <DeviceCheck />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{todayAppointments.length}</div>
            <p className="text-sm text-muted-foreground">Today's Sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{upcomingAppointments.length}</div>
            <p className="text-sm text-muted-foreground">Upcoming Sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{appointments.length}</div>
            <p className="text-sm text-muted-foreground">Total Sessions</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="today" className="space-y-4">
        <TabsList>
          <TabsTrigger value="today">Today's Sessions</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="all">All Sessions</TabsTrigger>
        </TabsList>

        <TabsContent value="today">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Today's Telehealth Sessions ({todayAppointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {todayAppointments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No telehealth sessions scheduled for today
                </div>
              ) : (
                <div className="space-y-4">
                  {todayAppointments.map((appointment) => (
                    <div key={appointment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-lg">
                      <div className="flex items-center gap-4">
                        <div className="text-sm font-mono bg-muted px-2 py-1 rounded">
                          {formatTime(appointment.appointment_date, tz)}
                        </div>
                        <div>
                          <p className="font-medium">
                            {[appointment.profiles?.first_name, appointment.profiles?.last_name].filter(Boolean).join(" ") || "Patient"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {appointment.reason_for_visit}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{STATUS_LABELS[appointment.status] ?? appointment.status}</Badge>
                        <span className="px-2 py-1 rounded-full text-xs border border-border text-muted-foreground whitespace-nowrap">
                          Video coming soon
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upcoming">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                Upcoming Sessions ({upcomingAppointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingAppointments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No upcoming telehealth sessions
                </div>
              ) : (
                <div className="space-y-4">
                  {upcomingAppointments.map((appointment) => (
                    <div key={appointment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-lg">
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <div className="text-sm font-medium">
                            {formatDate(appointment.appointment_date, tz)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatTime(appointment.appointment_date, tz)}
                          </div>
                        </div>
                        <div>
                          <p className="font-medium">
                            {[appointment.profiles?.first_name, appointment.profiles?.last_name].filter(Boolean).join(" ") || "Patient"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {appointment.reason_for_visit}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">{STATUS_LABELS[appointment.status] ?? appointment.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                All Telehealth Sessions ({appointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {appointments.map((appointment) => (
                  <div key={appointment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <div className="text-sm font-medium">
                          {formatDate(appointment.appointment_date, tz)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatTime(appointment.appointment_date, tz)}
                        </div>
                      </div>
                      <div>
                        <p className="font-medium">
                          {[appointment.profiles?.first_name, appointment.profiles?.last_name].filter(Boolean).join(" ") || "Patient"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {appointment.reason_for_visit}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{STATUS_LABELS[appointment.status] ?? appointment.status}</Badge>
                      {["booked", "checked_in", "in_room"].includes(appointment.status) && new Date(appointment.appointment_date) >= new Date() && (
                        <span className="px-2 py-1 rounded-full text-xs border border-border text-muted-foreground whitespace-nowrap">
                          Video coming soon
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {appointments.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No telehealth sessions found
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TelehealthSession;
