import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createShoppingRequest, listMyShoppingRequests } from "@/lib/services/personal-shopping";

/**
 * GET /api/v1/shopping-requests
 * Auth: Bearer <token>
 *
 * Lists the authenticated customer's own personal shopping requests,
 * each with its quotation history. Module 21 — see the README for why
 * this is modeled separately from packages (a request exists before
 * there's anything physical to track).
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listMyShoppingRequests(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/shopping-requests
 * Auth: Bearer <token>
 * Body: {
 *   description, productUrl?, screenshotUrl?, size?, color?, model?,
 *   budgetJpy?, preferredDeadline?,
 *   purchaseMode?: "BUY_FOR_ME" | "FIND_FOR_ME" | "NEGOTIATE_FOR_ME" | "BID_FOR_ME" | "VISIT_STORE_FOR_ME" | "RESERVE_FOR_ME",
 *   modeDetails?: object  (shape depends on purchaseMode — see migration 0050's column comment)
 * }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.description) {
    return apiError("description is required", 400, "invalid_request");
  }

  const { data, error } = await createShoppingRequest(authResult.auth.supabase, authResult.auth.userId, {
    productUrl: body.productUrl,
    screenshotUrl: body.screenshotUrl,
    description: body.description,
    size: body.size,
    color: body.color,
    model: body.model,
    budgetJpy: body.budgetJpy,
    preferredDeadline: body.preferredDeadline,
    purchaseMode: body.purchaseMode,
    modeDetails: body.modeDetails,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
