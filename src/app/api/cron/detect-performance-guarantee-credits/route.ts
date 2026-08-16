import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { findCreditCandidates, issueCreditsFromCandidates } from "@/lib/services/performance-guarantee-credits";

/**
 * GET /api/cron/detect-performance-guarantee-credits
 *
 * Module 83 — Section 64. Same Vercel Cron pattern as Modules
 * 19/46/50/73/74.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const candidates = await findCreditCandidates(supabase);
  const issued = await issueCreditsFromCandidates(supabase, candidates);

  return NextResponse.json({ candidatesFound: candidates.length, issued });
}
