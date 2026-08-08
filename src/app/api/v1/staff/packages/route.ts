import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createStaffPackage } from "@/lib/services/warehouse";
import type { PackageStatus } from "@/lib/types";

/**
 * POST /api/v1/staff/packages
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { customerId, merchant, status, trackingNumber?, description?,
 *         weightG?, lengthCm?, widthCm?, heightCm?, notes?, photoUrl? }
 *
 * For warehouse tools registering a package for a customer already
 * identified via GET /api/v1/staff/customers — any status, unlike the
 * customer-facing POST /api/v1/packages which always starts at
 * EXPECTED. Same distinction as the web app's Inventory "Register
 * package" form vs. a customer's own "Add tracking number".
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.customerId || !body.status) {
    return apiError("customerId and status are required", 400, "invalid_request");
  }

  const { data, error } = await createStaffPackage(authResult.auth.supabase, authResult.auth.userId, {
    customerId: body.customerId,
    trackingNumber: body.trackingNumber,
    merchant: body.merchant,
    description: body.description,
    status: body.status as PackageStatus,
    weightG: body.weightG,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    notes: body.notes,
    photoUrl: body.photoUrl,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
