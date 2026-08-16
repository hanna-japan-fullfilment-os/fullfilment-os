import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPackageHandlingInstructions, setPackageHandlingInstructions } from "@/lib/services/package-handling-instructions";

/**
 * GET /api/v1/packages/:id/handling-instructions
 * Auth: Bearer <token> — RLS restricts to the caller's own package
 * instructions (customer) or all (staff).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const instructions = await getPackageHandlingInstructions(authResult.auth.supabase, id);
  return apiSuccess(instructions);
}

/**
 * PATCH /api/v1/packages/:id/handling-instructions
 * Auth: Bearer <token>
 *
 * Module 39 — Section 20's per-item consolidation rules. Upserts, so
 * this can be called repeatedly as the customer changes their mind.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await setPackageHandlingInstructions(authResult.auth.supabase, id, authResult.auth.userId, {
    holdForFutureShipment: body.holdForFutureShipment,
    packagingPreference: body.packagingPreference,
    addExtraProtection: body.addExtraProtection,
    photographBeforePacking: body.photographBeforePacking,
    doNotOpen: body.doNotOpen,
    separateFromOtherProducts: body.separateFromOtherProducts,
    wantsReturnToSeller: body.wantsReturnToSeller,
    disposeUnwantedInserts: body.disposeUnwantedInserts,
    removeInvoicesPromotionalMaterial: body.removeInvoicesPromotionalMaterial,
    requestsQuantitySplit: body.requestsQuantitySplit,
    notes: body.notes,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
