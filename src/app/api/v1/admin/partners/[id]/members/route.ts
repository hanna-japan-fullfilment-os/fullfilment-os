import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { addPartnerMember } from "@/lib/services/white-label-partners";

/** POST /api/v1/admin/partners/:id/members — staff only. Body: { userId, role }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.userId || !body.role) return apiError("userId and role are required", 400, "invalid_request");

  const { error } = await addPartnerMember(authResult.auth.supabase, id, body.userId, body.role);
  if (error) return apiError(error, 400);
  return apiSuccess({ added: true }, 201);
}
