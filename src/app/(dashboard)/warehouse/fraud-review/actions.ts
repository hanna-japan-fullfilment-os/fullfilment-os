"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as fraudService from "@/lib/services/fraud-detection";

export async function resolveFlagAction(
  flagId: string,
  resolutionNotes: string,
  status: "CLEARED" | "CONFIRMED_ABUSE" | "ACCOUNT_ACTIONED"
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await fraudService.resolveFlag(supabase, flagId, user.id, resolutionNotes, status);
  if (!result.error) revalidatePath("/warehouse/fraud-review");
  return result;
}

export async function runDetectionAction(): Promise<{ error: string | null; created: number }> {
  const supabase = await createClient();
  const candidates = await fraudService.findFraudCandidates(supabase);
  const created = await fraudService.createFlagsFromCandidates(supabase, candidates);
  revalidatePath("/warehouse/fraud-review");
  return { error: null, created };
}
