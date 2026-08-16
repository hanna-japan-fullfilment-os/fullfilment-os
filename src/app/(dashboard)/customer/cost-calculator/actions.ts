"use server";

import { createClient } from "@/lib/supabase/server";
import { calculateLandedCost, type LandedCostInput, type LandedCostBreakdown } from "@/lib/services/landed-cost";

export async function estimateLandedCost(
  input: Omit<LandedCostInput, "destinationCountry">
): Promise<{ breakdown: LandedCostBreakdown | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { breakdown: null, error: "Not signed in" };

  const { data: profile } = await supabase.from("profiles").select("country").eq("id", user.id).single();
  if (!profile?.country) {
    return { breakdown: null, error: "Add a destination country to your profile first" };
  }

  const result = await calculateLandedCost(supabase, {
    ...input,
    destinationCountry: profile.country,
  });

  return result;
}
