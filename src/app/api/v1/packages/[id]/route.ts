import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPackageForCustomer, cancelExpectedPackage } from "@/lib/services/packages";

/**
 * GET /api/v1/packages/:id
 * Auth: Bearer <token>
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data, error } = await getPackageForCustomer(authResult.auth.supabase, authResult.auth.userId, id);
  if (error) return apiError(error, 404);
  return apiSuccess(data);
}

/**
 * DELETE /api/v1/packages/:id
 * Auth: Bearer <token>
 *
 * Only succeeds while the package is still EXPECTED and belongs to the
 * caller — enforced by RLS (packages: customer delete own while
 * expected), same rule as the web app's "Remove" button.
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await cancelExpectedPackage(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
