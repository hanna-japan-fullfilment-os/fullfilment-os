import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { findFraudCandidates, createFlagsFromCandidates } from "@/lib/services/fraud-detection";

/**
 * POST /api/v1/staff/fraud-review/detect
 * staff only. Scans for the three real, detectable risk signals
 * (suspicious high-value purchases, prohibited products, marketplace
 * seller collusion patterns) and creates flags for any that don't
 * already have an open flag for the same customer/risk type.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const candidates = await findFraudCandidates(authResult.auth.supabase);
  const created = await createFlagsFromCandidates(authResult.auth.supabase, candidates);
  return apiSuccess({ candidatesFound: candidates.length, created });
}
