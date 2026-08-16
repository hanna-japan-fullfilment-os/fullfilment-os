import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { openEntries } from "@/lib/services/limited-releases";

/** POST /api/v1/admin/limited-releases/:id/open-entries — staff only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await openEntries(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ opened: true });
}
