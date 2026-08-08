import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateProhibitedItem, deleteProhibitedItem } from "@/lib/services/prohibited-items";

/** PATCH /api/v1/admin/prohibited-items/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateProhibitedItem(authResult.auth.supabase, id, {
    destinationCountry: body.destinationCountry,
    itemPattern: body.itemPattern,
    reason: body.reason,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}

/** DELETE /api/v1/admin/prohibited-items/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await deleteProhibitedItem(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
