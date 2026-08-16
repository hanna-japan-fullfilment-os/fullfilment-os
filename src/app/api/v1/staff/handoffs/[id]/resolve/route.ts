import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { resolveHandoff } from "@/lib/services/human-handoff";

/** POST /api/v1/staff/handoffs/:id/resolve — Auth: Bearer <token>, staff only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await resolveHandoff(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ resolved: true });
}
