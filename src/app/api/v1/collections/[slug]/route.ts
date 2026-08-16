import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getCollectionBySlug } from "@/lib/services/collections";

/** GET /api/v1/collections/:slug — Auth: Bearer <token> */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { slug } = await params;
  const result = await getCollectionBySlug(authResult.auth.supabase, slug);
  if (!result.collection) return apiError("Collection not found", 404);
  return apiSuccess(result);
}
