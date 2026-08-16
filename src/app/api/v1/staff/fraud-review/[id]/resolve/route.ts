import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { resolveFlag } from "@/lib/services/fraud-detection";

/** POST /api/v1/staff/fraud-review/:id/resolve — staff only. Body: { resolutionNotes, status }. status is CLEARED, CONFIRMED_ABUSE, or ACCOUNT_ACTIONED. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.resolutionNotes || !body.status) return apiError("resolutionNotes and status are required", 400, "invalid_request");

  const { error } = await resolveFlag(authResult.auth.supabase, id, authResult.auth.userId, body.resolutionNotes, body.status);
  if (error) return apiError(error, 400);
  return apiSuccess({ resolved: true });
}
