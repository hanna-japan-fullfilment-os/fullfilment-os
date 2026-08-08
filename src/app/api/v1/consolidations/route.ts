import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listConsolidationsForCustomer, requestConsolidation } from "@/lib/services/consolidation";

/**
 * GET /api/v1/consolidations
 * Auth: Bearer <token>
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listConsolidationsForCustomer(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/consolidations
 * Auth: Bearer <token>
 * Body: { packageIds: string[] }
 *
 * All the actual validation (ownership, STORED status, no
 * double-booking a package into two jobs) happens inside
 * create_consolidation_job itself (Module 6) — this endpoint is a thin
 * HTTP wrapper, same code path the web app's Server Action uses.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!Array.isArray(body.packageIds) || body.packageIds.length < 2) {
    return apiError("packageIds must be an array of at least 2 package IDs", 400, "invalid_request");
  }

  const { data, error } = await requestConsolidation(authResult.auth.supabase, body.packageIds);
  if (error) return apiError(error, 400);
  return apiSuccess({ jobId: data }, 201);
}
