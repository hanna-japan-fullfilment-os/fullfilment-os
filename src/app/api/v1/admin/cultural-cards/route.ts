import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createCard, listAllCards } from "@/lib/services/cultural-cards";

/** GET /api/v1/admin/cultural-cards — Auth: Bearer <token>, staff only. Full library. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const cards = await listAllCards(authResult.auth.supabase);
  return apiSuccess(cards);
}

/**
 * POST /api/v1/admin/cultural-cards
 * Auth: Bearer <token>, staff only.
 * Body: { category, title, explanationPt, explanationEn? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.category || !body.title || !body.explanationPt) {
    return apiError("category, title, and explanationPt are required", 400, "invalid_request");
  }

  const { data, error } = await createCard(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
