import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { findFraudCandidates, createFlagsFromCandidates } from "@/lib/services/fraud-detection";

/**
 * GET /api/cron/detect-fraud-signals
 *
 * Module 74 — Section 55. Same Vercel Cron pattern as Modules 19/46/50/73.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const candidates = await findFraudCandidates(supabase);
  const created = await createFlagsFromCandidates(supabase, candidates);

  return NextResponse.json({ candidatesFound: candidates.length, created });
}
