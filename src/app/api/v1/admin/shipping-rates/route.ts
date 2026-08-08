import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listRates, createRate } from "@/lib/services/shipping-rates";

/** GET /api/v1/admin/shipping-rates — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listRates(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/** POST /api/v1/admin/shipping-rates — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.carrier || !body.destinationCountry || body.weightMaxG === undefined || body.priceJpy === undefined) {
    return apiError(
      "carrier, destinationCountry, weightMaxG, and priceJpy are required",
      400,
      "invalid_request"
    );
  }

  const { error } = await createRate(authResult.auth.supabase, {
    carrier: body.carrier,
    destinationCountry: body.destinationCountry,
    weightMinG: body.weightMinG ?? 0,
    weightMaxG: body.weightMaxG,
    priceJpy: body.priceJpy,
    estimatedDaysMin: body.estimatedDaysMin ?? 1,
    estimatedDaysMax: body.estimatedDaysMax ?? 1,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ created: true }, 201);
}
