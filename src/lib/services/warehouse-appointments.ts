import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type AppointmentType = "PICKUP" | "LOCAL_DELIVERY";
export type AppointmentStatus = "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type LocalDeliveryDestinationType = "HOTEL" | "AIRPORT" | "TEMPORARY_RESIDENCE";

export interface WarehouseAppointment {
  id: string;
  customer_id: string;
  appointment_type: AppointmentType;
  scheduled_at: string;
  status: AppointmentStatus;
  delivery_destination_type: LocalDeliveryDestinationType | null;
  delivery_address: string | null;
  identity_verification_method: string | null;
  notes: string | null;
  completed_by: string | null;
  completed_at: string | null;
  created_at: string;
}

export async function createAppointment(
  supabase: SupabaseClient,
  customerId: string,
  input: {
    appointmentType: AppointmentType;
    scheduledAt: string;
    packageIds: string[];
    deliveryDestinationType?: LocalDeliveryDestinationType;
    deliveryAddress?: string;
    notes?: string;
  }
): Promise<ServiceResult<{ id: string }>> {
  const { data: appointment, error } = await supabase
    .from("warehouse_appointments")
    .insert({
      customer_id: customerId,
      appointment_type: input.appointmentType,
      scheduled_at: input.scheduledAt,
      delivery_destination_type: input.deliveryDestinationType || null,
      delivery_address: input.deliveryAddress || null,
      notes: input.notes || null,
    })
    .select("id")
    .single();

  if (error || !appointment) return { data: null, error: error?.message ?? "Failed to create appointment" };

  if (input.packageIds.length > 0) {
    const { error: linkError } = await supabase
      .from("appointment_packages")
      .insert(input.packageIds.map((packageId) => ({ appointment_id: appointment.id, package_id: packageId })));
    if (linkError) return { data: { id: appointment.id }, error: `Appointment created, but linking packages failed: ${linkError.message}` };
  }

  return { data: { id: appointment.id }, error: null };
}

export async function listMyAppointments(supabase: SupabaseClient, customerId: string): Promise<WarehouseAppointment[]> {
  const { data } = await supabase
    .from("warehouse_appointments")
    .select("*")
    .eq("customer_id", customerId)
    .order("scheduled_at", { ascending: true })
    .returns<WarehouseAppointment[]>();

  return data ?? [];
}

export async function listUpcomingAppointmentsForStaff(supabase: SupabaseClient): Promise<(WarehouseAppointment & { customerName: string })[]> {
  const { data } = await supabase
    .from("warehouse_appointments")
    .select("*, profiles(full_name)")
    .in("status", ["REQUESTED", "CONFIRMED"])
    .order("scheduled_at", { ascending: true })
    .returns<(WarehouseAppointment & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((a) => {
    const { profiles, ...rest } = a;
    return { ...rest, customerName: profiles?.full_name ?? "Unknown" };
  });
}

export async function confirmAppointment(supabase: SupabaseClient, appointmentId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("warehouse_appointments").update({ status: "CONFIRMED" }).eq("id", appointmentId);
  return { data: null, error: error?.message ?? null };
}

/**
 * Staff-only, enforced inside the database function itself (not just
 * RLS) — verified live: a customer's own direct attempt to call this
 * was rejected outright, since self-certifying an in-person pickup
 * would let someone falsely claim an item they never collected.
 */
export async function completeAppointment(
  supabase: SupabaseClient,
  appointmentId: string,
  identityVerificationMethod: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("complete_warehouse_appointment", {
    p_appointment_id: appointmentId,
    p_identity_verification_method: identityVerificationMethod,
  });
  return { data: null, error: error?.message ?? null };
}
