import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getMyEntry } from "@/lib/services/limited-releases";

/** GET /api/v1/limited-releases/:id/my-entry — Auth: Bearer <token>. The caller's own entry status, if any. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const entry = await getMyEntry(authResult.auth.supabase, id, authResult.auth.userId);
  return apiSuccess(entry);
}
