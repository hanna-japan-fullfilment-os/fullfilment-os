import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateLandedCostRule, deleteLandedCostRule } from "@/lib/services/landed-cost-rules";

/** PATCH /api/v1/admin/landed-cost-rules/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateLandedCostRule(authResult.auth.supabase, id, {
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
  return apiSuccess({ updated: true });
}

/** DELETE /api/v1/admin/landed-cost-rules/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await deleteLandedCostRule(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
