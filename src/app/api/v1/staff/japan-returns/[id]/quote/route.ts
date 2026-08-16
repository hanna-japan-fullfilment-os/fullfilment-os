import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { submitReturnQuote } from "@/lib/services/japan-returns";

/**
 * POST /api/v1/staff/japan-returns/:id/quote
 * Auth: Bearer <token>, staff only.
 * Body: { sellerReturnDeadline?, sellerAcceptanceRequirements?, japanReturnShippingJpy, hannaHandlingFeeJpy, nonRefundableCostsJpy?, nonRefundableNotes? }
 *
 * expectedRefundJpy is computed from real numbers when the package
 * links to a known price, not typed in freehand.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.japanReturnShippingJpy !== "number" || typeof body.hannaHandlingFeeJpy !== "number") {
    return apiError("japanReturnShippingJpy and hannaHandlingFeeJpy are required", 400, "invalid_request");
  }

  const { data, error } = await submitReturnQuote(authResult.auth.supabase, id, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data);
}
