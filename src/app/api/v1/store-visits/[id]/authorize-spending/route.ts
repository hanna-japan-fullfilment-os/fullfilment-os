import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { authorizeSpending } from "@/lib/services/store-visit-concierge";

/**
 * POST /api/v1/store-visits/:id/authorize-spending
 * Auth: Bearer <token> — enforced server-side that this is the
 * requesting customer, and that the limit covers the confirmed
 * service fee.
 * Body: { spendingLimitJpy }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.spendingLimitJpy !== "number") return apiError("spendingLimitJpy is required", 400, "invalid_request");

  const { error } = await authorizeSpending(authResult.auth.supabase, id, body.spendingLimitJpy);
  if (error) return apiError(error, 400);
  return apiSuccess({ authorized: true });
}
