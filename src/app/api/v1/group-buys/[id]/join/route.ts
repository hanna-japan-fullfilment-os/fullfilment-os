import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { joinCampaign } from "@/lib/services/group-buy";

/**
 * POST /api/v1/group-buys/:id/join
 * Auth: Bearer <token>
 * Body: { quantity?: number, successUrl: string, cancelUrl: string }
 *
 * Creates a PENDING_PAYMENT participation and a real Stripe checkout
 * session. Only the verified webhook marks it PAID.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.successUrl || !body.cancelUrl) {
    return apiError("successUrl and cancelUrl are required", 400, "invalid_request");
  }

  const { data, error } = await joinCampaign(
    authResult.auth.supabase,
    id,
    body.quantity || 1,
    body.successUrl,
    body.cancelUrl
  );

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
