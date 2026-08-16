import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { resolveDelayNotice } from "@/lib/services/delay-detection";

/** POST /api/v1/delay-notices/:id/resolve — Auth: Bearer <token>, staff only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await resolveDelayNotice(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ resolved: true });
}
