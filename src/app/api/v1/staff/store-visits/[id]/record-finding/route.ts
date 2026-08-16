import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { recordFinding } from "@/lib/services/store-visit-concierge";

/**
 * POST /api/v1/staff/store-visits/:id/record-finding
 * staff only, enforced server-side too. Also callable again while
 * still awaiting customer approval, to correct a price.
 * Body: { observedPriceJpy }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.observedPriceJpy !== "number") return apiError("observedPriceJpy is required", 400, "invalid_request");

  const { error } = await recordFinding(authResult.auth.supabase, id, body.observedPriceJpy);
  if (error) return apiError(error, 400);
  return apiSuccess({ recorded: true });
}
