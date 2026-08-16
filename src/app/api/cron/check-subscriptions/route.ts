import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { checkSubscriptions } from "@/lib/services/subscription-replenishment";

/**
 * GET /api/cron/check-subscriptions
 *
 * Module 50 — Section 31. Same Vercel Cron pattern as Modules 19/46.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const result = await checkSubscriptions(supabase);

  return NextResponse.json(result);
}
