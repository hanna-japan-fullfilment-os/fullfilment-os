import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getSustainabilitySummary } from "@/lib/services/sustainability";

/** GET /api/v1/sustainability — Auth: Bearer <token>. Module 84 — Section 65. The caller's own real sustainability metrics. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const summary = await getSustainabilitySummary(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(summary);
}
