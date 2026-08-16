"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolveHandoff } from "@/lib/services/human-handoff";

export async function resolveHandoffAction(handoffId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await resolveHandoff(supabase, handoffId);
  if (!result.error) {
    revalidatePath("/warehouse/handoffs");
    revalidatePath(`/warehouse/handoffs/${handoffId}`);
  }
  return result;
}
