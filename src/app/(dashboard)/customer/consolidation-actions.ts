"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requestConsolidation as requestConsolidationService, cancelConsolidation as cancelConsolidationService } from "@/lib/services/consolidation";
import { getConsolidationAdvice, type ConsolidationAdviceResult } from "@/lib/ai-advisor";
import {
  getConsolidationRecommendations as getConsolidationRecommendationsService,
  type ConsolidationRecommendations,
} from "@/lib/services/smart-consolidation";
import { getPackagingPolicyComparison, type PackagingPolicyOption } from "@/lib/services/packaging-studio";
import { getShipmentScenarios, type ShipmentScenarios } from "@/lib/services/shipment-scenario-builder";

/**
 * Module 22 — Smart Consolidation. Structured, computed scenarios with
 * real prices from the actual rate table — distinct from
 * getConsolidationAdviceForCurrentUser below (Module 15), which gives
 * free-text LLM advice. Complementary, not redundant: this answers
 * "what will it actually cost under three different strategies,"
 * the AI advisor answers "should I wait for more packages."
 */
export async function getConsolidationRecommendations(packageIds: string[]): Promise<ConsolidationRecommendations> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { scenarios: [], separateShippingEstimateJpy: null, bestSavingsJpy: null, delayAdvisory: null, error: "Not signed in" };
  }

  return getConsolidationRecommendationsService(supabase, user.id, packageIds);
}

/**
 * Module 38 — Section 19's packaging studio. Uses the customer's own
 * scenario-selected carrier so the price comparison matches whichever
 * shipping method they've already been looking at, rather than an
 * arbitrary default.
 */
export async function getPackagingPolicyComparisonAction(
  packageIds: string[],
  carrier: string
): Promise<{ options: PackagingPolicyOption[]; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { options: [], error: "Not signed in" };

  const { data: profile } = await supabase.from("profiles").select("country").eq("id", user.id).single();
  if (!profile?.country) {
    return { options: [], error: "Add a destination country to your profile to compare packaging policies" };
  }

  const options = await getPackagingPolicyComparison(supabase, packageIds, profile.country, carrier);
  return { options, error: null };
}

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

/**
 * Module 40 — Section 21's shipment scenario builder. Three
 * structurally different box-grouping plans, not carrier/price
 * variations on the same box (that's getConsolidationRecommendations
 * above, Module 22).
 */
export async function getShipmentScenariosAction(packageIds: string[]): Promise<ShipmentScenarios> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { scenarioA: null, scenarioB: null, scenarioC: null, error: "Not signed in" };
  }

  return getShipmentScenarios(supabase, user.id, packageIds);
}
