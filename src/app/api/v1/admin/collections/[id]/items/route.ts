import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { addCollectionItem } from "@/lib/services/collections";

/**
 * POST /api/v1/admin/collections/:id/items — Auth: Bearer <token>,
 * ADMIN only (RLS-enforced).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { data, error } = await addCollectionItem(authResult.auth.supabase, id, {
    productId: body.productId,
    externalUrl: body.externalUrl,
    externalName: body.externalName,
    externalImageUrl: body.externalImageUrl,
    notes: body.notes,
    releaseDate: body.releaseDate,
    sequence: body.sequence,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
