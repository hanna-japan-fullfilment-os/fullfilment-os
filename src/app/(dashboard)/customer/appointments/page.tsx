import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewAppointmentForm } from "./NewAppointmentForm";
import { listMyAppointments } from "@/lib/services/warehouse-appointments";

const STATUS_COLORS: Record<string, string> = {
  REQUESTED: "text-slate-muted",
  CONFIRMED: "text-indigo",
  COMPLETED: "text-sage",
  CANCELLED: "text-vermilion",
  NO_SHOW: "text-vermilion",
};

export default async function AppointmentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [appointments, { data: availablePackages }] = await Promise.all([
    listMyAppointments(supabase, user!.id),
    supabase.from("packages").select("id, merchant").eq("customer_id", user!.id).eq("status", "STORED"),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse Appointments"
        title="Visiting Japan? Skip international shipping"
        description="Schedule a warehouse pickup or local delivery to your hotel, airport service, or temporary residence."
      />

      <div className="mb-6">
        <NewAppointmentForm availablePackages={availablePackages ?? []} />
      </div>

      {appointments.length === 0 ? (
        <EmptyState title="No appointments" body="Request one above." />
      ) : (
        <div className="space-y-2">
          {appointments.map((a) => (
            <div key={a.id} className="rounded-md border border-sand-border bg-white/60 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">
                  {a.appointment_type === "PICKUP" ? "Warehouse pickup" : `Local delivery (${a.delivery_destination_type})`}
                </p>
                <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[a.status] ?? "text-ink"}`}>{a.status}</span>
              </div>
              <p className="text-xs text-slate-muted">{new Date(a.scheduled_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
