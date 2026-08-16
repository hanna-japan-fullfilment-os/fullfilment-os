import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getSelectionForPackage, selectProtectionTier } from "@/lib/services/protection-tiers";

/** GET /api/v1/packages/:id/protection — Auth: Bearer <token>. Current selection, if any. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const selection = await getSelectionForPackage(authResult.auth.supabase, id);
  return apiSuccess(selection);
}

/**
 * POST /api/v1/packages/:id/protection
 * Auth: Bearer <token>
 * Body: { tierKey }
 *
 * Real composition: sets the linked Module 24 inspection tier via the
 * same RPC the existing inspection-request flow uses.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.tierKey) return apiError("tierKey is required", 400, "invalid_request");

  const { error } = await selectProtectionTier(authResult.auth.supabase, id, authResult.auth.userId, body.tierKey);
  if (error) return apiError(error, 400);
  return apiSuccess({ selected: true });
}
