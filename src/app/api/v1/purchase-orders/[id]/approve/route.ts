import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { approvePurchaseOrder } from "@/lib/services/b2b-accounts";

/** POST /api/v1/purchase-orders/:id/approve — Auth: Bearer <token>, restricted to OWNER/APPROVER of the account internally. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await approvePurchaseOrder(authResult.auth.supabase, id);
  if (error) return apiError(error, 403);
  return apiSuccess({ approved: true });
}
