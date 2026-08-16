import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";

/** GET /api/v1/admin/brazil-reference-prices — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await authResult.auth.supabase
    .from("brazil_reference_prices")
    .select("*")
    .order("last_reviewed_at", { ascending: false });

  if (error) return apiError(error.message, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/admin/brazil-reference-prices — Auth: Bearer <token>,
 * ADMIN only (RLS-enforced). Manual staff research — this build has
 * no live Brazilian marketplace data access.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.productName || body.priceBrlLow == null || body.priceBrlHigh == null) {
    return apiError("productName, priceBrlLow, and priceBrlHigh are required", 400, "invalid_request");
  }

  const { data, error } = await authResult.auth.supabase
    .from("brazil_reference_prices")
    .insert({
      product_id: body.productId || null,
      product_name: body.productName,
      price_brl_low: body.priceBrlLow,
      price_brl_high: body.priceBrlHigh,
      source_description: body.sourceDescription || null,
      recorded_by: authResult.auth.userId,
      last_reviewed_at: new Date().toISOString().slice(0, 10),
    })
    .select("id")
    .single();

  if (error) return apiError(error.message, 400);
  return apiSuccess(data, 201);
}
