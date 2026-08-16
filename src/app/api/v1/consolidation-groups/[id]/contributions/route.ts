import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { contributePackage, getGroupDetail } from "@/lib/services/shared-consolidation";

/** GET /api/v1/consolidation-groups/:id/contributions — full group detail, Auth: Bearer <token> */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const detail = await getGroupDetail(authResult.auth.supabase, id);
  return apiSuccess(detail);
}

/**
 * POST /api/v1/consolidation-groups/:id/contributions
 * Auth: Bearer <token> — RLS restricts this to an accepted member
 * contributing their own package.
 * Body: { packageId: string }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.packageId) return apiError("packageId is required", 400, "invalid_request");

  const { error } = await contributePackage(authResult.auth.supabase, id, authResult.auth.userId, body.packageId);
  if (error) return apiError(error, 400);
  return apiSuccess({ contributed: true }, 201);
}
