import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createGroup } from "@/lib/services/shared-consolidation";

/**
 * POST /api/v1/consolidation-groups
 * Auth: Bearer <token>
 * Body: { name: string, costAllocationMethod?: string }
 *
 * Module 44 — Section 25's shared consolidation. The caller becomes
 * the group administrator.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.name) return apiError("name is required", 400, "invalid_request");

  const { data, error } = await createGroup(
    authResult.auth.supabase,
    authResult.auth.userId,
    body.name,
    body.costAllocationMethod || "EQUAL_SHARE"
  );

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
