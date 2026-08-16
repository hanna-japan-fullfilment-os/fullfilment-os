import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listWishlist, addToWishlist } from "@/lib/services/wishlist";

/**
 * GET /api/v1/wishlist
 * Auth: Bearer <token>
 * Module 29 — Section 9's wishlist.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listWishlist(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/wishlist
 * Auth: Bearer <token>
 * Body: { productId?, externalUrl?, externalName?, description?, targetPriceJpy?, notifyOnRestock?, notifyOnPriceDrop?, notes? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  const { data, error } = await addToWishlist(authResult.auth.supabase, authResult.auth.userId, {
    productId: body.productId,
    externalUrl: body.externalUrl,
    externalName: body.externalName,
    description: body.description,
    targetPriceJpy: body.targetPriceJpy,
    notifyOnRestock: body.notifyOnRestock,
    notifyOnPriceDrop: body.notifyOnPriceDrop,
    notes: body.notes,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
