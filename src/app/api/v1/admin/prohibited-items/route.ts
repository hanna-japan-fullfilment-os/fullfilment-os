import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listProhibitedItems, createProhibitedItem } from "@/lib/services/prohibited-items";

/** GET /api/v1/admin/prohibited-items — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listProhibitedItems(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/** POST /api/v1/admin/prohibited-items — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.destinationCountry || !body.itemPattern || !body.reason) {
    return apiError("destinationCountry, itemPattern, and reason are required", 400, "invalid_request");
  }

  const { error } = await createProhibitedItem(authResult.auth.supabase, authResult.auth.userId, {
    destinationCountry: body.destinationCountry,
    itemPattern: body.itemPattern,
    reason: body.reason,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ created: true }, 201);
}
