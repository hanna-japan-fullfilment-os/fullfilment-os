import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createGiftRequest, listMyGiftRequests } from "@/lib/services/gift-concierge";

/** GET /api/v1/gift-requests — Auth: Bearer <token>. Module 51 — Section 32. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listMyGiftRequests(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(requests);
}

/**
 * POST /api/v1/gift-requests
 * Auth: Bearer <token>
 * Body: { recipientName, occasion?, budgetBrl?, interests?, targetDeliveryDate?, preferredStyle?, giftWrapping?, storyCardRequested?, ... }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.recipientName) return apiError("recipientName is required", 400, "invalid_request");

  const { data, error } = await createGiftRequest(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
