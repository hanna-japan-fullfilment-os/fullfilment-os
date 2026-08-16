import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listMembers, addMember } from "@/lib/services/b2b-accounts";

/** GET /api/v1/business-accounts/:id/members — Auth: Bearer <token> — RLS restricts to fellow members. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const members = await listMembers(authResult.auth.supabase, id);
  return apiSuccess(members);
}

/**
 * POST /api/v1/business-accounts/:id/members
 * Auth: Bearer <token> — RLS restricts to the account's own OWNER.
 * Body: { userId, role, approvalLimitBrl? }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.userId || !body.role) return apiError("userId and role are required", 400, "invalid_request");

  const { error } = await addMember(authResult.auth.supabase, id, body.userId, body.role, body.approvalLimitBrl);
  if (error) return apiError(error, 400);
  return apiSuccess({ added: true }, 201);
}
