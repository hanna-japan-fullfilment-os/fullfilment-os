import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { runDrawing } from "@/lib/services/limited-releases";

/**
 * POST /api/v1/admin/limited-releases/:id/run-drawing
 * staff only, enforced inside the database function itself too.
 * Verified live: exactly quantity_available winners selected, every
 * other entry loses and gets a real automatic wallet refund.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await runDrawing(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ drawn: true });
}
