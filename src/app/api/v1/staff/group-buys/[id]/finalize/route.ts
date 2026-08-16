import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { finalizeCampaign } from "@/lib/services/group-buy";

/**
 * POST /api/v1/staff/group-buys/:id/finalize
 * Auth: Bearer <token>, staff only.
 * Body: { outcome: "FINALIZED" | "CANCELLED" }
 *
 * CANCELLED refunds every paid participant to their Hanna Wallet.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (body.outcome !== "FINALIZED" && body.outcome !== "CANCELLED") {
    return apiError("outcome must be FINALIZED or CANCELLED", 400, "invalid_request");
  }

  const { error } = await finalizeCampaign(authResult.auth.supabase, id, body.outcome);
  if (error) return apiError(error, 400);
  return apiSuccess({ finalized: true });
}
