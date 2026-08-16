import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createCreatorCollection, listMyCreatorCollections } from "@/lib/services/collections";

/** GET /api/v1/collections/mine — Auth: Bearer <token>. Module 65 — Section 46. The caller's own creator collections. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const collections = await listMyCreatorCollections(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(collections);
}

/**
 * POST /api/v1/collections/mine
 * Auth: Bearer <token>
 * Body: { title, slug, description?, isPublished }
 *
 * Any authenticated user can create their own public collection — no
 * commission rate can be set here even if passed; a database trigger
 * enforces that only an admin ever sets one.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.title || !body.slug) return apiError("title and slug are required", 400, "invalid_request");

  const { data, error } = await createCreatorCollection(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
