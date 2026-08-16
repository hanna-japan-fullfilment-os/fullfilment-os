import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listLandedCostRules, createLandedCostRule } from "@/lib/services/landed-cost-rules";

/** GET /api/v1/admin/landed-cost-rules — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listLandedCostRules(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/admin/landed-cost-rules — Auth: Bearer <token>, ADMIN
 * only (RLS-enforced). Adding a new rule version does not retire
 * older ones automatically — set `active: false` on superseded rows
 * yourself, or leave them for historical reference.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (
    !body.ruleVersion ||
    !body.effectiveDate ||
    body.importTaxPercent === undefined ||
    body.icmsPercent === undefined
  ) {
    return apiError(
      "ruleVersion, effectiveDate, importTaxPercent, and icmsPercent are required",
      400,
      "invalid_request"
    );
  }

  const { data, error } = await createLandedCostRule(authResult.auth.supabase, authResult.auth.userId, {
    ruleVersion: body.ruleVersion,
    effectiveDate: body.effectiveDate,
    destinationState: body.destinationState,
    shipmentType: body.shipmentType ?? "PERSONAL",
    importTaxPercent: body.importTaxPercent,
    icmsPercent: body.icmsPercent,
    deMinimisThresholdUsd: body.deMinimisThresholdUsd,
    sourceDescription: body.sourceDescription,
    sourceUrl: body.sourceUrl,
    needsVerification: body.needsVerification ?? true,
    active: body.active ?? true,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
