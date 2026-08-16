import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getRecordForPackage, getRecordWithItems } from "@/lib/services/unboxing-evidence";

/**
 * GET /api/v1/packages/:id/unboxing-evidence
 * Auth: Bearer <token> — RLS restricts to the package's own owner.
 *
 * Customer-facing read — "this protects both Hanna and the customer
 * during disputes" only holds if the customer can actually see it.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const record = await getRecordForPackage(authResult.auth.supabase, id);
  if (!record) return apiSuccess(null);

  const result = await getRecordWithItems(authResult.auth.supabase, record.id);
  return apiSuccess(result);
}
