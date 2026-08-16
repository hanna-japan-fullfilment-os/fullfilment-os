"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAppointment } from "@/lib/services/warehouse-appointments";
import type { AppointmentType, LocalDeliveryDestinationType } from "@/lib/services/warehouse-appointments";

export async function createAppointmentAction(input: {
  appointmentType: AppointmentType;
  scheduledAt: string;
  packageIds: string[];
  deliveryDestinationType?: LocalDeliveryDestinationType;
  deliveryAddress?: string;
  notes?: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createAppointment(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/appointments");
  return { error: result.error };
}
