import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { markShipmentShipped } from "@/lib/services/notifications";

/**
 * POST /api/v1/shipments/:id/ship
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * LABEL_CREATED -> SHIPPED. Sends the customer a notification email.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await markShipmentShipped(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ shipped: true });
}
