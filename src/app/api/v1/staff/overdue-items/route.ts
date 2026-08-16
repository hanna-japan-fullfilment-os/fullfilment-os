import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { findOverdueItems } from "@/lib/services/delay-detection";

/**
 * GET /api/v1/staff/overdue-items
 * Auth: Bearer <token>, staff only.
 *
 * Real candidates from real date comparisons — a review queue for
 * staff to investigate and, where genuinely warranted, write a real
 * delay notice for. Not itself a customer-facing notification.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const candidates = await findOverdueItems(authResult.auth.supabase);
  return apiSuccess(candidates);
}
