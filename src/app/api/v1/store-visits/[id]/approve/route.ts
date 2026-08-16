import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { approvePurchase } from "@/lib/services/store-visit-concierge";

/**
 * POST /api/v1/store-visits/:id/approve
 * Auth: Bearer <token>
 *
 * The real ceiling enforcement — rejects if the observed price plus
 * service fee exceeds the customer's own authorized spending limit,
 * enforced inside the database function, verified live.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await approvePurchase(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ approved: true });
}
