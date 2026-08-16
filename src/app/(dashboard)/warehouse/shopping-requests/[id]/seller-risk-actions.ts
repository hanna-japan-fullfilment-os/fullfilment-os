"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as sellerRiskService from "@/lib/services/seller-risk";

export type { SellerRiskAssessmentInput, SellerRiskAssessment, RiskLevel } from "@/lib/services/seller-risk";

export async function searchSellerAssessments(query: string) {
  const supabase = await createClient();
  return sellerRiskService.searchSellerAssessments(supabase, query);
}

export async function upsertSellerAssessment(input: sellerRiskService.SellerRiskAssessmentInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { data: null, error: "Not signed in" };

  const result = await sellerRiskService.upsertSellerAssessment(supabase, user.id, input);
  if (!result.error) revalidatePath("/warehouse/shopping-requests");
  return result;
}

export async function linkAssessmentToRequest(
  requestId: string,
  assessmentId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await sellerRiskService.linkAssessmentToRequest(supabase, requestId, assessmentId);
  if (!result.error) {
    revalidatePath(`/warehouse/shopping-requests/${requestId}`);
  }
  return result;
}
