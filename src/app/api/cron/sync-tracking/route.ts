import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { syncShipmentTracking } from "@/lib/services/tracking-sync";

/**
 * GET /api/cron/sync-tracking
 *
 * Triggered on a schedule by Vercel Cron (see vercel.json) — not meant
 * to be called by users or the frontend. Vercel automatically sends
 * `Authorization: Bearer $CRON_SECRET` on its own scheduled
 * invocations when CRON_SECRET is set as an env var; this route
 * verifies that header so an arbitrary internet request can't trigger
 * it (which would otherwise let someone force-mark shipments delivered
 * by spamming this endpoint, or just waste your carrier API quota).
 *
 * Uses the service-role client since there's no user session — this is
 * infrastructure calling itself, not a user-triggered action.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceRoleClient();
  const result = await syncShipmentTracking(supabase);

  return NextResponse.json(result);
}
