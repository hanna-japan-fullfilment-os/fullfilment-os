import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { AppointmentRow } from "./AppointmentRow";
import { listUpcomingAppointmentsForStaff } from "@/lib/services/warehouse-appointments";

export default async function WarehouseAppointmentsPage() {
  const supabase = await createClient();
  const appointments = await listUpcomingAppointmentsForStaff(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Appointments"
        description="Real identity verification and item handover — completing an appointment updates linked packages to Picked Up Locally, a real status distinct from international shipping."
      />

      {appointments.length === 0 ? (
        <EmptyState title="No upcoming appointments" body="Nothing scheduled right now." />
      ) : (
        <div className="space-y-2">
          {appointments.map((a) => (
            <AppointmentRow key={a.id} appointment={a} />
          ))}
        </div>
      )}
    </div>
  );
}
