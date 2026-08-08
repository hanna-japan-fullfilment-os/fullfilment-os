"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as thresholdsService from "@/lib/services/customs-thresholds";

export type { ThresholdInput } from "@/lib/services/customs-thresholds";

export async function createThreshold(input: thresholdsService.ThresholdInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await thresholdsService.createThreshold(supabase, input);
  if (!error) revalidatePath("/admin/customs-thresholds");
  return { error };
}

export async function updateThreshold(
  id: string,
  input: thresholdsService.ThresholdInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await thresholdsService.updateThreshold(supabase, id, input);
  if (!error) {
    revalidatePath("/admin/customs-thresholds");
    revalidatePath(`/admin/customs-thresholds/${id}`);
  }
  return { error };
}

export async function deleteThreshold(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await thresholdsService.deleteThreshold(supabase, id);
  if (!error) revalidatePath("/admin/customs-thresholds");
  return { error };
}
