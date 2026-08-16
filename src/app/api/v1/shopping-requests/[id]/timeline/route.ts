import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getOrderTimeline } from "@/lib/services/order-timeline";

/**
 * GET /api/v1/shopping-requests/:id/timeline
 * Auth: Bearer <token> — scoped by the same RLS as the underlying
 * personal_shopping_requests row. Module 87 — Section 68's "order
 * details and timeline," composed from the real request/quotation/
 * package/consolidation/shipment chain — this system has no single
 * "order" entity, so this is a real, read-only composition, not a
 * new table.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const timeline = await getOrderTimeline(authResult.auth.supabase, id);
  return apiSuccess(timeline);
}
