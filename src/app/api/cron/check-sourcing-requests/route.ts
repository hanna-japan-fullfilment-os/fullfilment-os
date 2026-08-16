import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { checkSourcingRequests } from "@/lib/services/sourcing-agent";

/**
 * GET /api/cron/check-sourcing-requests
 *
 * Module 46 — Section 27's sourcing agent. Same pattern as Module 19's
 * /api/cron/sync-tracking: triggered on a schedule by Vercel Cron (see
 * vercel.json), not meant to be called by users. Vercel automatically
 * sends `Authorization: Bearer $CRON_SECRET` on scheduled invocations
 * when CRON_SECRET is set; this route verifies that header so an
 * arbitrary internet request can't trigger it (which would otherwise
 * let someone spam Anthropic API calls against Hanna's own key at
 * Hanna's expense).
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const result = await checkSourcingRequests(supabase);

  return NextResponse.json(result);
}
