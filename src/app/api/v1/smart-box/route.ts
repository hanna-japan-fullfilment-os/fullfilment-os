import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getSmartBoxPlan } from "@/lib/services/smart-box";

/**
 * GET /api/v1/smart-box
 * Auth: Bearer <token>
 *
 * Module 30 — "Hanna Smart Box." No body needed — automatically pulls
 * every STORED package the authenticated customer has and answers
 * "what's the best way to send everything in my warehouse right now."
 * Composes Module 22 (Smart Consolidation) and Module 27 (restrictions
 * checker) rather than duplicating their logic.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const plan = await getSmartBoxPlan(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(plan);
}
