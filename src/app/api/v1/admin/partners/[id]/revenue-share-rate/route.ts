import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { setRevenueShareRate } from "@/lib/services/white-label-partners";

/**
 * PATCH /api/v1/admin/partners/:id/revenue-share-rate
 * The route itself requires staff auth, but real enforcement is a
 * database trigger requiring a genuine ADMIN session — verified live:
 * a WAREHOUSE-role session's attempt at this same write was silently
 * reverted, while an ADMIN session's identical write succeeded.
 * Body: { rate } — a decimal, e.g. 0.15 for 15%.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.rate !== "number") return apiError("rate is required", 400, "invalid_request");

  const { error } = await setRevenueShareRate(authResult.auth.supabase, id, body.rate);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
