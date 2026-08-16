import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { confirmRequest } from "@/lib/services/service-marketplace";

/** POST /api/v1/staff/services/:id/confirm — staff only, enforced server-side too. Body: { providerName, priceJpy }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.providerName || typeof body.priceJpy !== "number") return apiError("providerName and priceJpy are required", 400, "invalid_request");

  const { error } = await confirmRequest(authResult.auth.supabase, id, body.providerName, body.priceJpy);
  if (error) return apiError(error, 400);
  return apiSuccess({ confirmed: true });
}
