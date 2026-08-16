import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPackagingPolicyComparison } from "@/lib/services/packaging-studio";

/**
 * POST /api/v1/packaging-studio/compare
 * Auth: Bearer <token>
 * Body: { packageIds: string[], destinationCountry: string, carrier: string }
 *
 * Module 38 — Section 19's packaging studio. Shows the estimated
 * effect on price and risk for all five policies before the customer
 * chooses one — the source document's own explicit requirement.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!Array.isArray(body.packageIds) || body.packageIds.length === 0 || !body.destinationCountry || !body.carrier) {
    return apiError("packageIds, destinationCountry, and carrier are required", 400, "invalid_request");
  }

  const options = await getPackagingPolicyComparison(
    authResult.auth.supabase,
    body.packageIds,
    body.destinationCountry,
    body.carrier
  );

  return apiSuccess(options);
}
