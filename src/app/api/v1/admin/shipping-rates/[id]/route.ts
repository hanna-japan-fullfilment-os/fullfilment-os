import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateRate, deleteRate } from "@/lib/services/shipping-rates";

/** PATCH /api/v1/admin/shipping-rates/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateRate(authResult.auth.supabase, id, {
    carrier: body.carrier,
    destinationCountry: body.destinationCountry,
    weightMinG: body.weightMinG,
    weightMaxG: body.weightMaxG,
    priceJpy: body.priceJpy,
    estimatedDaysMin: body.estimatedDaysMin,
    estimatedDaysMax: body.estimatedDaysMax,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}

/** DELETE /api/v1/admin/shipping-rates/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await deleteRate(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
