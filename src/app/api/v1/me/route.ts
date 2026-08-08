import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getMe, updateMyProfile } from "@/lib/services/profile";

/**
 * GET /api/v1/me
 * Auth: Bearer <token>
 *
 * The first call any client that isn't the original web app should
 * make right after signing in — profile, role, and (for customers)
 * warehouse account + the exact address lines to paste into a
 * Japanese store's checkout. Every other /api/v1/ route assumes the
 * caller already knows this; this is where that knowledge comes from.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await getMe(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 404);
  return apiSuccess(data);
}

/**
 * PATCH /api/v1/me
 * Auth: Bearer <token>
 *
 * Updates the caller's own profile (name, address, tax ID, etc.) — not
 * role. See src/lib/services/users.ts for role changes, which are
 * admin-only and enforced independently by RLS and a database trigger.
 */
export async function PATCH(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.fullName) {
    return apiError("fullName is required", 400, "invalid_request");
  }

  const { error } = await updateMyProfile(authResult.auth.supabase, authResult.auth.userId, {
    fullName: body.fullName,
    company: body.company,
    phone: body.phone,
    addressLine1: body.addressLine1,
    addressLine2: body.addressLine2,
    buildingApartment: body.buildingApartment,
    city: body.city,
    stateProvince: body.stateProvince,
    postalCode: body.postalCode,
    country: body.country,
    cpf: body.cpf,
    taxId: body.taxId,
    taxIdType: body.taxIdType,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
