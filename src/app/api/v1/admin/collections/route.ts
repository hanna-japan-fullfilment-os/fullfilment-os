import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listAllCollections, createCollection } from "@/lib/services/collections";

/** GET /api/v1/admin/collections — Auth: Bearer <token>, staff (sees unpublished too) */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listAllCollections(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/** POST /api/v1/admin/collections — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.title || !body.slug) {
    return apiError("title and slug are required", 400, "invalid_request");
  }

  const { data, error } = await createCollection(authResult.auth.supabase, authResult.auth.userId, {
    title: body.title,
    slug: body.slug,
    description: body.description,
    collectionType: body.collectionType ?? "CURATED",
    isPublished: body.isPublished ?? false,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
