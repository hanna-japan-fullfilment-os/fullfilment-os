import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createServiceRequest, listMyServiceRequests } from "@/lib/services/service-marketplace";

/** GET /api/v1/services — Auth: Bearer <token>. Module 81 — Section 62. The caller's own service requests. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listMyServiceRequests(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(requests);
}

/** POST /api/v1/services — Auth: Bearer <token>. Body: { packageId, serviceType, customerNotes? }. */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.packageId || !body.serviceType) return apiError("packageId and serviceType are required", 400, "invalid_request");

  const { data, error } = await createServiceRequest(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
