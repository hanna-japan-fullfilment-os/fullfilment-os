import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createHandoff, listOpenHandoffs } from "@/lib/services/human-handoff";

/** GET /api/v1/staff/handoffs — Auth: Bearer <token>, staff only. Module 57 — Section 38. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const handoffs = await listOpenHandoffs(authResult.auth.supabase);
  return apiSuccess(handoffs);
}

/**
 * POST /api/v1/staff/handoffs
 * Auth: Bearer <token>, staff only.
 * Body: { customerId, triggerSource, detectedIssue, referenceType?, referenceId?, customerPreferredResolution? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.customerId || !body.triggerSource || !body.detectedIssue) {
    return apiError("customerId, triggerSource, and detectedIssue are required", 400, "invalid_request");
  }

  const { data, error } = await createHandoff(authResult.auth.supabase, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
