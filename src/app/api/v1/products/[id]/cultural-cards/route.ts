import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getCardsForProduct } from "@/lib/services/cultural-cards";

/** GET /api/v1/products/:id/cultural-cards — Auth: Bearer <token>. Module 52 — Section 33. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const cards = await getCardsForProduct(authResult.auth.supabase, id);
  return apiSuccess(cards);
}
