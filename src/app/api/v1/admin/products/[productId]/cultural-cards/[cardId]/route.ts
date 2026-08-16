import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { attachCardToProduct, detachCardFromProduct } from "@/lib/services/cultural-cards";

/** POST — Attach a cultural card to a product. Auth: Bearer <token>, staff only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ productId: string; cardId: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { productId, cardId } = await params;
  const { error } = await attachCardToProduct(authResult.auth.supabase, productId, cardId);
  if (error) return apiError(error, 400);
  return apiSuccess({ attached: true }, 201);
}

/** DELETE — Detach a cultural card from a product. Auth: Bearer <token>, staff only. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ productId: string; cardId: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { productId, cardId } = await params;
  const { error } = await detachCardFromProduct(authResult.auth.supabase, productId, cardId);
  if (error) return apiError(error, 400);
  return apiSuccess({ detached: true });
}
