import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";

/** DELETE /api/v1/admin/brazil-reference-prices/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await authResult.auth.supabase.from("brazil_reference_prices").delete().eq("id", id);
  if (error) return apiError(error.message, 400);
  return apiSuccess({ deleted: true });
}
