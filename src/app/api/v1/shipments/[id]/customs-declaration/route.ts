import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { buildCustomsDeclaration } from "@/lib/services/customs";

/**
 * POST /api/v1/shipments/:id/customs-declaration
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Generates (or regenerates, if one already exists) the customs
 * declaration for a shipment — see src/lib/services/customs.ts for the
 * full logic (product matching, prohibited-item checks, CN22/CN23
 * threshold). Idempotent: safe to call again after fixing a product's
 * HS code, it upserts rather than duplicating.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await buildCustomsDeclaration(authResult.auth.supabase, authResult.auth.userId, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ generated: true });
}

/**
 * GET /api/v1/shipments/:id/customs-declaration
 * Auth: Bearer <token> — customer (own shipment) or staff
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data, error } = await authResult.auth.supabase
    .from("customs_declarations")
    .select("*")
    .eq("shipment_id", id)
    .maybeSingle();

  if (error) return apiError(error.message, 500);
  return apiSuccess(data);
}
