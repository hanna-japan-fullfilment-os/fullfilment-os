import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { payForShipment } from "@/lib/services/shipments";

/**
 * POST /api/v1/shipments/:id/pay
 * Auth: Bearer <token>
 *
 * No payment provider is configured yet in this codebase — see
 * src/lib/payments.ts. This succeeds with a simulated payment and
 * "mocked": true in the response until a real provider is wired in.
 * Read that file's comment before building anything that assumes this
 * endpoint processes a real charge.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const result = await payForShipment(authResult.auth.supabase, id);

  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ paid: true, mocked: result.mocked });
}
