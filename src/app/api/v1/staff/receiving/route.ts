import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { receivePackage, findExpectedPackageByTrackingNumber } from "@/lib/services/warehouse";

/**
 * GET /api/v1/staff/receiving?trackingNumber=...
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * The Module 15 "quick match" lookup — finds which customer, if any,
 * pre-registered this tracking number, without staff needing to
 * already know whose package it is.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const trackingNumber = new URL(request.url).searchParams.get("trackingNumber") ?? "";
  if (!trackingNumber.trim()) {
    return apiError("Missing required query param: trackingNumber", 400, "invalid_request");
  }

  const match = await findExpectedPackageByTrackingNumber(authResult.auth.supabase, trackingNumber);
  return apiSuccess(match);
}

/**
 * POST /api/v1/staff/receiving
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { customerId, customerEmail, customerName, merchant,
 *         existingPackageId?, trackingNumber?, description?,
 *         weightG?, lengthCm?, widthCm?, heightCm?, notes?, photoUrl? }
 *
 * Confirms a package's arrival — either promoting a pre-registered
 * EXPECTED package (pass existingPackageId, from the GET lookup above)
 * or registering a brand new one directly at ARRIVED. Sends the
 * "package arrived" notification email either way (Module 5).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.customerId || !body.customerEmail || !body.customerName || !body.merchant) {
    return apiError(
      "customerId, customerEmail, customerName, and merchant are required",
      400,
      "invalid_request"
    );
  }

  const result = await receivePackage(authResult.auth.supabase, authResult.auth.userId, {
    customerId: body.customerId,
    customerEmail: body.customerEmail,
    customerName: body.customerName,
    existingPackageId: body.existingPackageId,
    trackingNumber: body.trackingNumber,
    merchant: body.merchant,
    description: body.description,
    weightG: body.weightG,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    notes: body.notes,
    photoUrl: body.photoUrl,
  });

  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ packageId: result.packageId, notified: result.notified }, 201);
}
