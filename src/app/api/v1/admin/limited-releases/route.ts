import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createRelease } from "@/lib/services/limited-releases";

/**
 * POST /api/v1/admin/limited-releases
 * staff only.
 * Body: { productName, description?, launchAt, entryDeadline, quantityAvailable, priceJpy }
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.productName || !body.launchAt || !body.entryDeadline || !body.quantityAvailable || !body.priceJpy) {
    return apiError("productName, launchAt, entryDeadline, quantityAvailable, and priceJpy are required", 400, "invalid_request");
  }

  const { data, error } = await createRelease(authResult.auth.supabase, authResult.auth.userId, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
