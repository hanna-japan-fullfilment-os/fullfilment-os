import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateCollection } from "@/lib/services/collections";

/** PATCH /api/v1/admin/collections/:id — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateCollection(authResult.auth.supabase, id, {
    title: body.title,
    slug: body.slug,
    description: body.description,
    collectionType: body.collectionType,
    isPublished: body.isPublished,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
