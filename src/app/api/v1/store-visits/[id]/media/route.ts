import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listMedia } from "@/lib/services/store-visit-concierge";

/** GET /api/v1/store-visits/:id/media — Auth: Bearer <token> — RLS restricts to the request's own owner. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const media = await listMedia(authResult.auth.supabase, id);
  return apiSuccess(media);
}
