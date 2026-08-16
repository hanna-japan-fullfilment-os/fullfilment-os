import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listPublishedCollections } from "@/lib/services/collections";

/**
 * GET /api/v1/collections
 * Auth: Bearer <token>
 * Module 29 — every published collection.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listPublishedCollections(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}
