import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateStaffPackage } from "@/lib/services/warehouse";
import type { PackageStatus } from "@/lib/types";

/**
 * PATCH /api/v1/staff/packages/:id
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Same fields as the web app's package edit form (Module 17's
 * warehouse-operations fields included) — see updateStaffPackage in
 * src/lib/services/warehouse.ts for the full shape.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.status) {
    return apiError("status is required", 400, "invalid_request");
  }

  const { error } = await updateStaffPackage(authResult.auth.supabase, authResult.auth.userId, {
    packageId: id,
    status: body.status as PackageStatus,
    merchant: body.merchant,
    description: body.description,
    weightG: body.weightG,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    notes: body.notes,
    photoUrl: body.photoUrl,
    shelfLocation: body.shelfLocation,
    inspectionPhotoUrl: body.inspectionPhotoUrl,
    wasOpened: body.wasOpened,
    wasRepacked: body.wasRepacked,
    retailBoxRemoved: body.retailBoxRemoved,
    bubbleWrapAdded: body.bubbleWrapAdded,
    storageFeeJpy: body.storageFeeJpy,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
