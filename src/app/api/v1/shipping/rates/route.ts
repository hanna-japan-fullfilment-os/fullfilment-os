import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getShippingOptions } from "@/lib/shipping";

/**
 * GET /api/v1/shipping/rates?country=Brazil&weight=3200
 * Auth: Bearer <token>
 *
 * weight is in grams, matching packages.weight_g elsewhere in the
 * schema. This supersedes the earlier /api/shipping/options route from
 * Module 10 — same underlying getShippingOptions function, now under
 * the versioned /api/v1/ namespace for consistency with everything
 * else in this module. The old route still works unchanged.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country");
  const weightParam = searchParams.get("weight");

  if (!country || !weightParam) {
    return apiError("Missing required query params: country, weight (grams)", 400, "invalid_request");
  }

  const weightG = Number(weightParam);
  if (!Number.isFinite(weightG) || weightG <= 0) {
    return apiError("weight must be a positive number, in grams", 400, "invalid_request");
  }

  try {
    const options = await getShippingOptions(authResult.auth.supabase, country, weightG);
    return apiSuccess(options);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Unknown error", 500);
  }
}
