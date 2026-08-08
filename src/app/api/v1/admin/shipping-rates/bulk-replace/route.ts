import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { bulkReplaceRatesForCarrier } from "@/lib/services/shipping-rates";

/**
 * POST /api/v1/admin/shipping-rates/bulk-replace
 * Auth: Bearer <token>, ADMIN only (RLS-enforced)
 * Body: { carrier, csv }
 *
 * Replaces EVERY existing tier for the given carrier, across all
 * destinations, with the pasted CSV — same "refresh" mechanism as
 * /admin/shipping-rates/import in the web app. csv rows:
 * destination_country,weight_min_g,weight_max_g,price_jpy,estimated_days_min,estimated_days_max
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.carrier || !body.csv) {
    return apiError("carrier and csv are required", 400, "invalid_request");
  }

  const result = await bulkReplaceRatesForCarrier(authResult.auth.supabase, body.carrier, body.csv);
  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ imported: result.imported });
}
