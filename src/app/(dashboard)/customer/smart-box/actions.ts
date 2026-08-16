"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ShippingPriorityPreference } from "@/lib/types";

export async function setShippingPreference(preference: ShippingPriorityPreference): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase
    .from("profiles")
    .update({ preferred_shipping_priority: preference })
    .eq("id", user.id);

  if (!error) revalidatePath("/customer/smart-box");
  return { error: error?.message ?? null };
}
