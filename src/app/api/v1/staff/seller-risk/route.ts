import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { searchSellerAssessments, upsertSellerAssessment } from "@/lib/services/seller-risk";

/**
 * GET /api/v1/staff/seller-risk?q=mercari-store-name
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Module 25 — search Hanna's internal seller-risk intelligence.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const q = new URL(request.url).searchParams.get("q") ?? undefined;
  const { data, error } = await searchSellerAssessments(authResult.auth.supabase, q);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/staff/seller-risk
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Upserts on (marketplace, sellerIdentifier) — re-assessing a
 * previously-researched seller updates the existing record.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.marketplace || !body.sellerIdentifier || !body.estimatedCounterfeitRisk || !body.hannaRecommendation) {
    return apiError(
      "marketplace, sellerIdentifier, estimatedCounterfeitRisk, and hannaRecommendation are required",
      400,
      "invalid_request"
    );
  }

  const { data, error } = await upsertSellerAssessment(authResult.auth.supabase, authResult.auth.userId, {
    marketplace: body.marketplace,
    sellerIdentifier: body.sellerIdentifier,
    sellerRating: body.sellerRating,
    transactionCount: body.transactionCount,
    accountAgeEstimate: body.accountAgeEstimate,
    negativeReviewPatterns: body.negativeReviewPatterns ?? false,
    negativeReviewNotes: body.negativeReviewNotes,
    suspiciousWording: body.suspiciousWording ?? false,
    suspiciousWordingNotes: body.suspiciousWordingNotes,
    stockPhotoUsage: body.stockPhotoUsage ?? false,
    priceBelowMarket: body.priceBelowMarket ?? false,
    returnsAvailable: body.returnsAvailable,
    estimatedCounterfeitRisk: body.estimatedCounterfeitRisk,
    hannaRecommendation: body.hannaRecommendation,
    notes: body.notes,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
