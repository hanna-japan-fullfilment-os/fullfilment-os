import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listCarrierRestrictions, upsertCarrierRestriction } from "@/lib/services/carrier-restrictions";

/** GET /api/v1/admin/carrier-restrictions — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listCarrierRestrictions(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/admin/carrier-restrictions — Auth: Bearer <token>,
 * ADMIN only (RLS-enforced). Upserts on (carrier, hazardCategory).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.carrier || !body.hazardCategory || !body.restrictionLevel) {
    return apiError("carrier, hazardCategory, and restrictionLevel are required", 400, "invalid_request");
  }

  const { data, error } = await upsertCarrierRestriction(authResult.auth.supabase, authResult.auth.userId, {
    carrier: body.carrier,
    hazardCategory: body.hazardCategory,
    restrictionLevel: body.restrictionLevel,
    requiresDocumentation: body.requiresDocumentation ?? false,
    notes: body.notes,
    sourceDescription: body.sourceDescription,
    needsVerification: body.needsVerification ?? true,
    active: body.active ?? true,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
