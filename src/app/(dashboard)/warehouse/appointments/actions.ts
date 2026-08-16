"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { confirmAppointment, completeAppointment } from "@/lib/services/warehouse-appointments";

export async function confirmAppointmentAction(appointmentId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await confirmAppointment(supabase, appointmentId);
  if (!result.error) revalidatePath("/warehouse/appointments");
  return result;
}

export async function completeAppointmentAction(appointmentId: string, identityVerificationMethod: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await completeAppointment(supabase, appointmentId, identityVerificationMethod);
  if (!result.error) revalidatePath("/warehouse/appointments");
  return result;
}
