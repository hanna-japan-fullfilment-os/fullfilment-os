import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createDispositionRequest, getDispositionRequestForPackage } from "@/lib/services/disposition-requests";

/**
 * GET /api/v1/packages/:id/disposition
 * Auth: Bearer <token> — RLS restricts to the package's own owner.
 * Module 62 — Section 43.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const disposition = await getDispositionRequestForPackage(authResult.auth.supabase, id);
  return apiSuccess(disposition);
}

/**
 * POST /api/v1/packages/:id/disposition
 * Auth: Bearer <token>
 * Body: { dispositionType }
 *
 * dispositionType RETURN_TO_SELLER composes Module 61's real return
 * flow directly.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.dispositionType) return apiError("dispositionType is required", 400, "invalid_request");

  const { data, error } = await createDispositionRequest(authResult.auth.supabase, id, authResult.auth.userId, body.dispositionType);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
