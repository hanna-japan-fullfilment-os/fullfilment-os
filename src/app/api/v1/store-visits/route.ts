import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createStoreVisitRequest, listMyStoreVisitRequests } from "@/lib/services/store-visit-concierge";

/** GET /api/v1/store-visits — Auth: Bearer <token>. Module 68 — Section 49. The caller's own requests. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listMyStoreVisitRequests(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(requests);
}

/** POST /api/v1/store-visits — Auth: Bearer <token>. Body: { description }. */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.description) return apiError("description is required", 400, "invalid_request");

  const { data, error } = await createStoreVisitRequest(authResult.auth.supabase, authResult.auth.userId, body.description);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
