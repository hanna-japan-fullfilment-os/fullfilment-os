import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { findCreditCandidates, issueCreditsFromCandidates } from "@/lib/services/performance-guarantee-credits";

/**
 * POST /api/v1/staff/performance-guarantee-credits/detect
 * staff only. Scans the three commitments genuinely under Hanna's
 * control (detailed inspection, consolidation, claim response) and
 * issues a real wallet credit for any operation past its committed
 * business days — skips anything already credited, enforced by a
 * real unique constraint, verified live.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const candidates = await findCreditCandidates(authResult.auth.supabase);
  const issued = await issueCreditsFromCandidates(authResult.auth.supabase, candidates);
  return apiSuccess({ candidatesFound: candidates.length, issued });
}
