import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { returnToWarehouse } from "@/lib/services/service-marketplace";

/**
 * POST /api/v1/staff/services/:id/return-to-warehouse
 * staff only, enforced inside the database function itself too.
 * Body: { returnPackageStatus } — the real package status this item
 * should be marked as now that it's genuinely back at the warehouse.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.returnPackageStatus) return apiError("returnPackageStatus is required", 400, "invalid_request");

  const { error } = await returnToWarehouse(authResult.auth.supabase, id, body.returnPackageStatus);
  if (error) return apiError(error, 400);
  return apiSuccess({ returned: true });
}
