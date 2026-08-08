import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateUserRole } from "@/lib/services/users";
import type { UserRole } from "@/lib/types";

const VALID_ROLES: UserRole[] = ["CUSTOMER", "WAREHOUSE", "ADMIN"];

/**
 * PATCH /api/v1/admin/users/:id
 * Auth: Bearer <token>, ADMIN only — enforced by RLS ("profiles: admin
 * update any") AND independently by the prevent_role_self_escalation
 * trigger (Module 13). A WAREHOUSE token gets a real database
 * rejection here, not just a UI restriction.
 * Body: { role: "CUSTOMER" | "WAREHOUSE" | "ADMIN" }
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!VALID_ROLES.includes(body.role)) {
    return apiError(`role must be one of: ${VALID_ROLES.join(", ")}`, 400, "invalid_request");
  }

  const { error } = await updateUserRole(authResult.auth.supabase, id, body.role as UserRole);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
