import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Clock, User, Search, DoorOpen, UserCheck, Ban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/errors";
import { usePractice } from "@/hooks/usePractice";
import { formatDate } from "@/lib/locale";
import { fetchPatientContacts, type PatientContact } from "@/lib/doctorPatients";
import { practiceErrorMessage } from "@/lib/practice";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Appointment {
  id: string;
  patient_id: string;
  appointment_date: string;
  appointment_type: string;
  status: string;
  reason_for_visit: string | null;
  notes: string | null;
  profiles?: {
    first_name: string | null;
    last_name: string | null;
    email: string;
  };
}

const AppointmentScheduler = () => {
  const { current } = usePractice();
  const providerId = current?.provider_id ?? null;
  const tz = current?.timezone ?? "Africa/Gaborone";
  const { toast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const fetchAppointments = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('provider_id', providerId ?? '')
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
      toast({
        variant: "destructive",
        title: "Error fetching appointments",
        description: errorMessage(error)
      });
    } finally {
      setLoading(false);
    }
  }, [providerId, toast]);

  useEffect(() => {
    if (providerId) {
      void fetchAppointments();
    }
  }, [providerId, fetchAppointments]);

  const updateAppointmentStatus = async (id: string, status: string, reason?: string) => {
    try {
      const { error } = await supabase.rpc("set_appointment_status", {
        _id: id,
        _status: status,
        _reason: reason ?? null,
      });

      if (error) throw error;
      await fetchAppointments();
      toast({
        title: "Appointment updated",
        description: `Status changed to ${status.replace(/_/g, " ")}`
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error updating appointment",
        description: practiceErrorMessage(error as { message?: string }, errorMessage(error))
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'booked': return <Badge className="bg-blue-100 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300">Booked</Badge>;
      case 'checked_in': return <Badge className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">Checked in</Badge>;
      case 'in_room': return <Badge className="bg-purple-100 dark:bg-purple-500/15 text-purple-800 dark:text-purple-300">In room</Badge>;
      case 'completed': return <Badge className="bg-green-100 dark:bg-green-500/15 text-green-800 dark:text-green-300">Completed</Badge>;
      case 'cancelled': return <Badge className="bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300">Cancelled</Badge>;
      case 'no_show': return <Badge className="bg-gray-100 dark:bg-muted text-gray-800 dark:text-gray-200">No Show</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  const filteredAppointments = appointments.filter(apt => 
    apt.profiles?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    apt.profiles?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    apt.profiles?.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    apt.reason_for_visit?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const localDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const todayAppointments = filteredAppointments.filter(apt => localDate(apt.appointment_date) === localDate(new Date().toISOString()));

  const upcomingAppointments = filteredAppointments.filter(apt => {
    const today = new Date();
    const aptDate = new Date(apt.appointment_date);
    return aptDate > today && ["booked", "checked_in", "in_room"].includes(apt.status);
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center">Loading appointments...</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{todayAppointments.length}</div>
            <p className="text-sm text-muted-foreground">Today's Appointments</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{upcomingAppointments.length}</div>
            <p className="text-sm text-muted-foreground">Upcoming</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {appointments.filter(apt => apt.status === 'booked').length}
            </div>
            <p className="text-sm text-muted-foreground">Scheduled</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {appointments.filter(apt => apt.status === 'completed').length}
            </div>
            <p className="text-sm text-muted-foreground">Completed</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="today" className="space-y-4">
        <TabsList>
          <TabsTrigger value="today">Today's Schedule</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="all">All Appointments</TabsTrigger>
        </TabsList>

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Search appointments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <TabsContent value="today">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Today's Schedule ({todayAppointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {todayAppointments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No appointments scheduled for today
                </div>
              ) : (
                <div className="space-y-4">
                  {todayAppointments.map((appointment) => (
                    <div key={appointment.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-lg">
                      <div className="flex items-center gap-4">
                        <div className="text-sm font-mono bg-muted px-2 py-1 rounded">
                          {new Date(appointment.appointment_date).toLocaleTimeString('en-GB', { timeZone: tz,
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                        <div>
                          <p className="font-medium">
                            {appointment.profiles?.first_name} {appointment.profiles?.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {appointment.appointment_type} - {appointment.reason_for_visit}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(appointment.status)}
                        {appointment.status === 'booked' && (
                          <div className="flex gap-1">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => updateAppointmentStatus(appointment.id, 'checked_in')}
                              aria-label="Check in appointment"
                            >
                              <UserCheck className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm" 
                              variant="outline"
                              onClick={() => updateAppointmentStatus(appointment.id, 'no_show')}
                              aria-label="Mark appointment no-show"
                            >
                              <Ban className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => { setCancelTarget(appointment.id); setCancelReason(""); }} aria-label="Cancel appointment"><Ban className="h-4 w-4" /></Button>
                          </div>
                        )}
                        {appointment.status === 'checked_in' && (
                          <Button size="sm" variant="outline" onClick={() => updateAppointmentStatus(appointment.id, 'in_room')} aria-label="Move appointment to in-room"><DoorOpen className="h-4 w-4" /></Button>
                        )}
                        {appointment.status === 'in_room' && (
                          <Button size="sm" variant="outline" onClick={() => updateAppointmentStatus(appointment.id, 'completed')} aria-label="Complete appointment">Complete</Button>
                        )}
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
                <Clock className="h-5 w-5" />
                Upcoming Appointments ({upcomingAppointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingAppointments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No upcoming appointments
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
                            {new Date(appointment.appointment_date).toLocaleTimeString('en-GB', { timeZone: tz,
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                        </div>
                        <div>
                          <p className="font-medium">
                            {appointment.profiles?.first_name} {appointment.profiles?.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {appointment.appointment_type} - {appointment.reason_for_visit}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(appointment.status)}
                      </div>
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
                <User className="h-5 w-5" />
                All Appointments ({filteredAppointments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="border rounded-lg overflow-x-auto">
                <div className="grid grid-cols-5 gap-4 p-4 min-w-[44rem] bg-muted font-medium text-sm">
                  <div>Date & Time</div>
                  <div>Patient</div>
                  <div>Type</div>
                  <div>Reason</div>
                  <div>Status</div>
                </div>
                {filteredAppointments.map((appointment) => (
                  <div key={appointment.id} className="grid grid-cols-5 gap-4 p-4 min-w-[44rem] border-t hover:bg-muted/50">
                    <div className="text-sm">
                      <div>{formatDate(appointment.appointment_date, tz)}</div>
                      <div className="text-muted-foreground">
                        {new Date(appointment.appointment_date).toLocaleTimeString('en-GB', { timeZone: tz,
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium">
                        {appointment.profiles?.first_name} {appointment.profiles?.last_name}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {appointment.profiles?.email}
                      </div>
                    </div>
                    <div className="text-sm">{appointment.appointment_type}</div>
                    <div className="text-sm">{appointment.reason_for_visit || '-'}</div>
                    <div>{getStatusBadge(appointment.status)}</div>
                  </div>
                ))}
              </div>
              {filteredAppointments.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No appointments found
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Cancel appointment</DialogTitle>
            <DialogDescription>Enter a cancellation reason to update the visit.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="scheduler-cancel-reason">Reason</Label>
            <Textarea id="scheduler-cancel-reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>Keep appointment</Button>
            <Button variant="destructive" disabled={!cancelReason.trim()} onClick={async () => {
              if (!cancelTarget) return;
              await updateAppointmentStatus(cancelTarget, "cancelled", cancelReason.trim());
              setCancelTarget(null);
            }}>Cancel appointment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AppointmentScheduler;
