import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { claimPartnerReferral } from "@/lib/services/white-label-partners";

/**
 * POST /api/v1/partners/:id/claim-referral
 * Auth: Bearer <token>
 *
 * Succeeds exactly once per customer, verified live — a second call
 * to a different partner ID is a silent no-op, never reassigning
 * attribution.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await claimPartnerReferral(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ claimed: true });
}
