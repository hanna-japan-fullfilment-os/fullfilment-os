import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";

/**
 * GET /api/v1/recommendation-confidence/:referenceId
 * Auth: Bearer <token> — RLS restricts to the assessment's own owner.
 * Module 70 — Section 51.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ referenceId: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { referenceId } = await params;
  const { data } = await authResult.auth.supabase
    .from("recommendation_confidence")
    .select("*")
    .eq("reference_id", referenceId)
    .maybeSingle();

  return apiSuccess(data);
}
