import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createClaim, listMyClaims } from "@/lib/services/claims";

const VALID_CLAIM_TYPES = [
  "INCORRECT_ITEM",
  "DAMAGED_PRODUCT",
  "MISSING_ACCESSORY",
  "SELLER_CANCELLATION",
  "MARKETPLACE_DISPUTE",
  "RETURN_TO_SELLER",
  "INTERNATIONAL_SHIPPING_CLAIM",
  "LOST_PACKAGE",
  "CUSTOMS_DOCUMENTATION_PROBLEM",
];

/**
 * GET /api/v1/claims
 * Auth: Bearer <token>
 * Module 28 — Section 8's returns and problem-resolution center.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listMyClaims(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/claims
 * Auth: Bearer <token>
 * Body: { claimType, description, requestedResolution?, packageId?, shipmentId? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!VALID_CLAIM_TYPES.includes(body.claimType)) {
    return apiError(`claimType must be one of: ${VALID_CLAIM_TYPES.join(", ")}`, 400, "invalid_request");
  }
  if (!body.description) {
    return apiError("description is required", 400, "invalid_request");
  }

  const { data, error } = await createClaim(authResult.auth.supabase, authResult.auth.userId, {
    claimType: body.claimType,
    description: body.description,
    requestedResolution: body.requestedResolution,
    packageId: body.packageId,
    shipmentId: body.shipmentId,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
