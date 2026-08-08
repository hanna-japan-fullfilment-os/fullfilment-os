import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateBox, setBoxActive, deleteBox } from "@/lib/services/boxes";

/**
 * PATCH /api/v1/admin/boxes/:id
 * Auth: Bearer <token>, ADMIN only (RLS-enforced)
 *
 * Pass just { "active": false } to toggle without a full update.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (Object.keys(body).length === 1 && "active" in body) {
    const { error } = await setBoxActive(authResult.auth.supabase, id, body.active);
    if (error) return apiError(error, 400);
    return apiSuccess({ updated: true });
  }

  const { error } = await updateBox(authResult.auth.supabase, id, {
    name: body.name,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    maxWeightKg: body.maxWeightKg,
    costJpy: body.costJpy,
    active: body.active ?? true,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}

/**
 * DELETE /api/v1/admin/boxes/:id
 * Auth: Bearer <token>, ADMIN only (RLS-enforced)
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await deleteBox(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
