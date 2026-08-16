import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createException, listOpenExceptions } from "@/lib/services/warehouse-exceptions";

/** GET /api/v1/staff/warehouse-exceptions — staff only. Module 73 — Section 54. Every open/in-progress exception. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const exceptions = await listOpenExceptions(authResult.auth.supabase);
  return apiSuccess(exceptions);
}

/**
 * POST /api/v1/staff/warehouse-exceptions
 * staff only.
 * Body: { exceptionType, packageId?, customerId?, description, ownerId?, deadline? }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.exceptionType || !body.description) return apiError("exceptionType and description are required", 400, "invalid_request");

  const { data, error } = await createException(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
