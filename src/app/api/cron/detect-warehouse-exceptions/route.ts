import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { findExceptionCandidates, createExceptionsFromCandidates } from "@/lib/services/warehouse-exceptions";

/**
 * GET /api/cron/detect-warehouse-exceptions
 *
 * Module 73 — Section 54. Same Vercel Cron pattern as Modules 19/46/50.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const candidates = await findExceptionCandidates(supabase);
  const created = await createExceptionsFromCandidates(supabase, candidates);

  return NextResponse.json({ candidatesFound: candidates.length, created });
}
