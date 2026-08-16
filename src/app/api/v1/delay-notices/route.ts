import { NextRequest } from "next/server";
import { authenticateUser, authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createDelayNotice, listMyDelayNotices } from "@/lib/services/delay-detection";

/** GET /api/v1/delay-notices — Auth: Bearer <token>. Module 54 — Section 35. The caller's own notices. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const notices = await listMyDelayNotices(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(notices);
}

/**
 * POST /api/v1/delay-notices
 * Auth: Bearer <token>, staff only.
 * Body: { customerId, referenceType, referenceId, stage, reason, whoCurrentlyControls, whatHannaHasDone, whatActionIsAvailable, newEstimatedDate?, compensationMayApply?, compensationNote? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  const required = ["customerId", "referenceType", "referenceId", "stage", "reason", "whoCurrentlyControls", "whatHannaHasDone", "whatActionIsAvailable"];
  const missing = required.filter((f) => !body[f]);
  if (missing.length > 0) return apiError(`Missing required fields: ${missing.join(", ")}`, 400, "invalid_request");

  const { data, error } = await createDelayNotice(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
