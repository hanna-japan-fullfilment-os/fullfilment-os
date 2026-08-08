"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requestConsolidation as requestConsolidationService, cancelConsolidation as cancelConsolidationService } from "@/lib/services/consolidation";
import { getConsolidationAdvice, type ConsolidationAdviceResult } from "@/lib/ai-advisor";

// Both this Server Action and POST /api/v1/consolidations call the same
// shared service — including the confirmation email, so an API/mobile
// caller gets identical behavior to this web form.
export async function requestConsolidation(
  packageIds: string[]
): Promise<{ error: string | null; jobId: string | null }> {
  const supabase = await createClient();

  const { data, error } = await requestConsolidationService(supabase, packageIds);

  revalidatePath("/customer");
  revalidatePath("/customer/packages");
  revalidatePath("/customer/consolidate");
  return { error, jobId: data };
}

export async function cancelConsolidation(jobId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();

  const { error } = await cancelConsolidationService(supabase, jobId);

  revalidatePath("/customer");
  revalidatePath("/customer/packages");
  revalidatePath("/customer/consolidate");
  return { error };
}

/**
 * On-demand only — never called automatically, and the result is
 * always just advisory text for the customer to read. See
 * src/lib/ai-advisor.ts for why this is a real API integration rather
 * than another mock.
 */
export async function getConsolidationAdviceForCurrentUser(): Promise<ConsolidationAdviceResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { advice: null, mocked: false, error: "Not signed in" };
  }

  const twoWeeksOut = new Date();
  twoWeeksOut.setDate(twoWeeksOut.getDate() + 14);

  const [{ data: stored }, { data: arriving }] = await Promise.all([
    supabase
      .from("packages")
      .select("merchant, weight_g")
      .eq("customer_id", user.id)
      .eq("status", "STORED"),
    supabase
      .from("packages")
      .select("merchant, expected_arrival_date")
      .eq("customer_id", user.id)
      .eq("status", "EXPECTED")
      .not("expected_arrival_date", "is", null)
      .lte("expected_arrival_date", twoWeeksOut.toISOString().slice(0, 10)),
  ]);

  return getConsolidationAdvice({
    storedPackages: (stored ?? []).map((p) => ({ merchant: p.merchant, weightG: p.weight_g })),
    arrivingSoon: (arriving ?? []).map((p) => ({
      merchant: p.merchant,
      expectedArrivalDate: p.expected_arrival_date,
    })),
  });
}
