import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createFlag, listOpenFlags } from "@/lib/services/fraud-detection";

/** GET /api/v1/staff/fraud-review — staff only. Module 74 — Section 55. Every open/in-review flag, highest risk first. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const flags = await listOpenFlags(authResult.auth.supabase);
  return apiSuccess(flags);
}

/**
 * POST /api/v1/staff/fraud-review
 * staff only. Manual flagging for any of the 11 real risk types — 8
 * of which are only ever created this way (see the migration for
 * exactly why: some require human judgment, some (reshipping fraud)
 * are structurally undetectable in this build's data model).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.riskType || typeof body.riskScore !== "number" || !body.description) {
    return apiError("riskType, riskScore, and description are required", 400, "invalid_request");
  }

  const { data, error } = await createFlag(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
