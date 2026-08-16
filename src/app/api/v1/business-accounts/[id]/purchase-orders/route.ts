import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listPurchaseOrders, createPurchaseOrderDraft } from "@/lib/services/b2b-accounts";

/** GET /api/v1/business-accounts/:id/purchase-orders — Auth: Bearer <token> — RLS restricts to fellow members. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const orders = await listPurchaseOrders(authResult.auth.supabase, id);
  return apiSuccess(orders);
}

/**
 * POST /api/v1/business-accounts/:id/purchase-orders
 * Auth: Bearer <token>
 * Body: { costCenter?, lineItems: [{ description, quantity, estimatedUnitPriceBrl }] }
 *
 * Creates a DRAFT — call /api/v1/purchase-orders/:id/submit to apply
 * the real approval-limit business rule.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!Array.isArray(body.lineItems)) return apiError("lineItems array is required", 400, "invalid_request");

  const { data, error } = await createPurchaseOrderDraft(authResult.auth.supabase, id, authResult.auth.userId, body.costCenter, body.lineItems);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
