import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getMemory, upsertMemory } from "@/lib/services/customer-service-memory";

/** GET /api/v1/customer-service-memory — Auth: Bearer <token>. Module 79 — Section 60. The caller's own stored preferences, if any. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const memory = await getMemory(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(memory);
}

/**
 * PATCH /api/v1/customer-service-memory
 * Auth: Bearer <token>
 * Body: { wantsOriginalPackaging?, acceptsMinorCosmeticDamage?, collectsSealedItems?, keepInvoicesAndDocumentation?, preferredCarrier?, carrierPriceThresholdBrl?, notes? }
 *
 * "Important decisions should remain visible and editable by the
 * customer" — every field is customer-owned; an upsert, not a
 * growing log.
 */
export async function PATCH(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  const result = await upsertMemory(authResult.auth.supabase, authResult.auth.userId, body);
  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ saved: true });
}
