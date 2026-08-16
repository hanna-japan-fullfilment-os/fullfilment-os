import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getBeautyIntelligence } from "@/lib/services/beauty-intelligence";

/**
 * GET /api/v1/beauty-intelligence/:productId
 * Auth: Bearer <token>
 *
 * Module 48 — Section 29. Cross-references the product's beauty
 * fields against the authenticated customer's own beauty profile —
 * always the caller's own profile, never another customer's.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { productId } = await params;
  const report = await getBeautyIntelligence(authResult.auth.supabase, authResult.auth.userId, productId);
  if (!report) return apiError("Product not found", 404);
  return apiSuccess(report);
}
