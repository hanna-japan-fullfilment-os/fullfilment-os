import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface SellerRiskAssessment {
  id: string;
  marketplace: string;
  seller_identifier: string;
  seller_rating: string | null;
  transaction_count: number | null;
  account_age_estimate: string | null;
  negative_review_patterns: boolean;
  negative_review_notes: string | null;
  suspicious_wording: boolean;
  suspicious_wording_notes: string | null;
  stock_photo_usage: boolean;
  price_below_market: boolean;
  returns_available: boolean | null;
  estimated_counterfeit_risk: RiskLevel;
  hanna_recommendation: RiskLevel;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string;
  created_at: string;
}

export interface SellerRiskAssessmentInput {
  marketplace: string;
  sellerIdentifier: string;
  sellerRating?: string;
  transactionCount?: number;
  accountAgeEstimate?: string;
  negativeReviewPatterns: boolean;
  negativeReviewNotes?: string;
  suspiciousWording: boolean;
  suspiciousWordingNotes?: string;
  stockPhotoUsage: boolean;
  priceBelowMarket: boolean;
  returnsAvailable?: boolean;
  estimatedCounterfeitRisk: RiskLevel;
  hannaRecommendation: RiskLevel;
  notes?: string;
}

export async function searchSellerAssessments(
  supabase: SupabaseClient,
  query?: string
): Promise<ServiceResult<SellerRiskAssessment[]>> {
  let q = supabase.from("seller_risk_assessments").select("*").order("reviewed_at", { ascending: false }).limit(50);
  if (query?.trim()) {
    q = q.or(`seller_identifier.ilike.%${query}%,marketplace.ilike.%${query}%`);
  }
  const { data, error } = await q.returns<SellerRiskAssessment[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

export async function getSellerAssessment(
  supabase: SupabaseClient,
  id: string
): Promise<SellerRiskAssessment | null> {
  const { data } = await supabase
    .from("seller_risk_assessments")
    .select("*")
    .eq("id", id)
    .single<SellerRiskAssessment>();
  return data ?? null;
}

/**
 * Upsert on (marketplace, seller_identifier) — re-assessing a
 * previously-researched seller updates the existing record instead of
 * creating a duplicate, which is what makes this an actual compounding
 * intelligence system rather than a pile of disconnected notes.
 */
export async function upsertSellerAssessment(
  supabase: SupabaseClient,
  userId: string,
  input: SellerRiskAssessmentInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("seller_risk_assessments")
    .upsert(
      {
        marketplace: input.marketplace,
        seller_identifier: input.sellerIdentifier,
        seller_rating: input.sellerRating || null,
        transaction_count: input.transactionCount ?? null,
        account_age_estimate: input.accountAgeEstimate || null,
        negative_review_patterns: input.negativeReviewPatterns,
        negative_review_notes: input.negativeReviewNotes || null,
        suspicious_wording: input.suspiciousWording,
        suspicious_wording_notes: input.suspiciousWordingNotes || null,
        stock_photo_usage: input.stockPhotoUsage,
        price_below_market: input.priceBelowMarket,
        returns_available: input.returnsAvailable ?? null,
        estimated_counterfeit_risk: input.estimatedCounterfeitRisk,
        hanna_recommendation: input.hannaRecommendation,
        notes: input.notes || null,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
      },
      { onConflict: "marketplace,seller_identifier" }
    )
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

/**
 * Links an assessment to a specific personal shopping request — this
 * is what makes the assessment visible to the customer at all (see
 * migration 0042's customer read policy, scoped to "linked to a
 * request I own").
 */
export async function linkAssessmentToRequest(
  supabase: SupabaseClient,
  requestId: string,
  assessmentId: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("personal_shopping_requests")
    .update({ seller_risk_assessment_id: assessmentId })
    .eq("id", requestId);

  return { data: null, error: error?.message ?? null };
}
