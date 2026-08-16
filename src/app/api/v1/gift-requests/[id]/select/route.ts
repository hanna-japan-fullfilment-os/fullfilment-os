import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createRequestFromGiftSuggestion } from "@/lib/services/gift-concierge";

/**
 * POST /api/v1/gift-requests/:id/select
 * Auth: Bearer <token>
 * Body: a ConciergeSuggestion object
 *
 * Turns a chosen suggestion into a real personal_shopping_request via
 * Module 21's pipeline, tagged to this gift request.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const suggestion = await request.json();
  if (!suggestion.productName) return apiError("A suggestion with productName is required", 400, "invalid_request");

  const { data, error } = await createRequestFromGiftSuggestion(authResult.auth.supabase, authResult.auth.userId, id, suggestion);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
