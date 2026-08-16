import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { removeFromWishlist } from "@/lib/services/wishlist";

/**
 * DELETE /api/v1/wishlist/:id
 * Auth: Bearer <token> — RLS restricts this to the caller's own item.
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await removeFromWishlist(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ removed: true });
}
