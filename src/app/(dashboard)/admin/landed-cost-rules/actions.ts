"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as rulesService from "@/lib/services/landed-cost-rules";

export type { LandedCostRuleInput } from "@/lib/services/landed-cost-rules";

export async function createLandedCostRule(
  input: rulesService.LandedCostRuleInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await rulesService.createLandedCostRule(supabase, user.id, input);
  if (!error) revalidatePath("/admin/landed-cost-rules");
  return { error };
}

export async function updateLandedCostRule(
  ruleId: string,
  input: rulesService.LandedCostRuleInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await rulesService.updateLandedCostRule(supabase, ruleId, input);
  if (!error) {
    revalidatePath("/admin/landed-cost-rules");
    revalidatePath(`/admin/landed-cost-rules/${ruleId}`);
  }
  return { error };
}

export async function deleteLandedCostRule(ruleId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await rulesService.deleteLandedCostRule(supabase, ruleId);
  if (!error) revalidatePath("/admin/landed-cost-rules");
  return { error };
}
