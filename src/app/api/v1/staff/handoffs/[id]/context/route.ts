import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getHandoffContext } from "@/lib/services/human-handoff";

/**
 * GET /api/v1/staff/handoffs/:id/context
 * Auth: Bearer <token>, staff only.
 *
 * The full assembled context — customer info, order history, current
 * packages, previous WhatsApp messages, upcoming deadlines, and
 * simple rule-based suggested actions. Everything composed live from
 * real data, nothing snapshotted or fabricated.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const context = await getHandoffContext(authResult.auth.supabase, id);
  return apiSuccess(context);
}
