import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createSubscription, listMySubscriptions } from "@/lib/services/subscription-replenishment";

/** GET /api/v1/subscriptions — Auth: Bearer <token>. Module 50 — Section 31. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const subscriptions = await listMySubscriptions(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(subscriptions);
}

/**
 * POST /api/v1/subscriptions
 * Auth: Bearer <token>
 * Body: { productId, estimatedDurationDays, lastPurchaseDate, bundleName?, autoReplenishEnabled? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.productId || !body.estimatedDurationDays || !body.lastPurchaseDate) {
    return apiError("productId, estimatedDurationDays, and lastPurchaseDate are required", 400, "invalid_request");
  }

  const { data, error } = await createSubscription(authResult.auth.supabase, authResult.auth.userId, {
    productId: body.productId,
    estimatedDurationDays: body.estimatedDurationDays,
    lastPurchaseDate: body.lastPurchaseDate,
    bundleName: body.bundleName,
    autoReplenishEnabled: body.autoReplenishEnabled,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
