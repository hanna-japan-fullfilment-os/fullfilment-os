import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { setCreatorCommissionRate } from "@/lib/services/collections";

/**
 * PATCH /api/v1/admin/collections/:id/commission-rate
 * Auth: Bearer <token> — the route itself requires staff auth, but
 * real enforcement is the database trigger (admin only), verified
 * live: a creator's own attempt to set this field is silently
 * ignored regardless of which layer it comes through.
 * Body: { rate } — a decimal, e.g. 0.05 for 5%.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.rate !== "number") return apiError("rate is required", 400, "invalid_request");

  const { error } = await setCreatorCommissionRate(authResult.auth.supabase, id, body.rate);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
