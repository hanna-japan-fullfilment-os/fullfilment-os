import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { markCompleted } from "@/lib/services/service-marketplace";

/** POST /api/v1/staff/services/:id/complete — staff only. Body: { staffNotes? }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { error } = await markCompleted(authResult.auth.supabase, id, body.staffNotes);
  if (error) return apiError(error, 400);
  return apiSuccess({ completed: true });
}
