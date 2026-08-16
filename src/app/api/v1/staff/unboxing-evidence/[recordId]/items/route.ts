import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { setEvidenceItem, getRecordWithItems } from "@/lib/services/unboxing-evidence";

/** GET /api/v1/staff/unboxing-evidence/:recordId/items — Auth: Bearer <token>, staff only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ recordId: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { recordId } = await params;
  const result = await getRecordWithItems(authResult.auth.supabase, recordId);
  return apiSuccess(result);
}

/**
 * POST /api/v1/staff/unboxing-evidence/:recordId/items
 * Auth: Bearer <token>, staff only.
 * Body: { evidenceType, mediaUrl?, notes? }
 *
 * Upserts — calling again for the same evidenceType updates it.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ recordId: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { recordId } = await params;
  const body = await request.json();
  if (!body.evidenceType) return apiError("evidenceType is required", 400, "invalid_request");

  const { error } = await setEvidenceItem(authResult.auth.supabase, recordId, body.evidenceType, {
    mediaUrl: body.mediaUrl,
    notes: body.notes,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ saved: true });
}
