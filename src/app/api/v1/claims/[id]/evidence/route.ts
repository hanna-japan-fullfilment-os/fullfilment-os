import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { addEvidence } from "@/lib/services/claims";

/**
 * POST /api/v1/claims/:id/evidence
 * Auth: Bearer <token> — customer (only while their own claim isn't
 * RESOLVED/REJECTED/CLOSED — enforced in Postgres, not just here) or
 * staff.
 * Body: { fileUrl, fileType, description? }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.fileUrl || !body.fileType) {
    return apiError("fileUrl and fileType are required", 400, "invalid_request");
  }

  const { error } = await addEvidence(
    authResult.auth.supabase,
    id,
    authResult.auth.userId,
    body.fileUrl,
    body.fileType,
    body.description
  );

  if (error) return apiError(error, 400);
  return apiSuccess({ added: true }, 201);
}
