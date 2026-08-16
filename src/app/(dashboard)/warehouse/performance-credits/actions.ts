"use server";

import { createClient } from "@/lib/supabase/server";
import { findCreditCandidates, issueCreditsFromCandidates } from "@/lib/services/performance-guarantee-credits";

export async function runDetectionAction(): Promise<{ error: string | null; issued: number }> {
  const supabase = await createClient();
  const candidates = await findCreditCandidates(supabase);
  const issued = await issueCreditsFromCandidates(supabase, candidates);
  return { error: null, issued };
}
