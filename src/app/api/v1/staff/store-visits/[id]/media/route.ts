import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { uploadMedia } from "@/lib/services/store-visit-concierge";

/**
 * POST /api/v1/staff/store-visits/:id/media
 * staff only. "Customer receives live photos or video" — this is the
 * real evidence the customer's approval decision is based on.
 * Body: { mediaType, mediaUrl, notes? }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.mediaType || !body.mediaUrl) return apiError("mediaType and mediaUrl are required", 400, "invalid_request");

  const { error } = await uploadMedia(authResult.auth.supabase, id, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess({ uploaded: true }, 201);
}
