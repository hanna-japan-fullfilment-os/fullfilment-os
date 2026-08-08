import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listThresholds, createThreshold } from "@/lib/services/customs-thresholds";

/** GET /api/v1/admin/customs-thresholds — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listThresholds(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/** POST /api/v1/admin/customs-thresholds — Auth: Bearer <token>, ADMIN only (RLS-enforced) */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.destinationCountry || body.cn23ThresholdJpy === undefined) {
    return apiError("destinationCountry and cn23ThresholdJpy are required", 400, "invalid_request");
  }

  const { error } = await createThreshold(authResult.auth.supabase, {
    destinationCountry: body.destinationCountry,
    cn23ThresholdJpy: body.cn23ThresholdJpy,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ created: true }, 201);
}
