import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { removeCollectionItem } from "@/lib/services/collections";

/** DELETE .../items/:itemId — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ itemId: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { itemId } = await params;
  const { error } = await removeCollectionItem(authResult.auth.supabase, itemId);
  if (error) return apiError(error, 400);
  return apiSuccess({ removed: true });
}
