"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requestInspectionTier, type InspectionTier } from "@/lib/services/inspection";

export async function requestInspection(packageId: string, tier: InspectionTier): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await requestInspectionTier(supabase, packageId, tier);
  if (!error) {
    revalidatePath("/customer/packages");
  }
  return { error };
}
