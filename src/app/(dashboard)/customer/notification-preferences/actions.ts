"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { setPreference, type NotificationEventType, type NotificationPreference } from "@/lib/services/notification-preferences";

export async function setPreferenceAction(
  eventType: NotificationEventType,
  channels: Partial<Omit<NotificationPreference, "customer_id" | "event_type">>
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await setPreference(supabase, user.id, eventType, channels);
  if (!result.error) revalidatePath("/customer/notification-preferences");
  return { error: result.error };
}
