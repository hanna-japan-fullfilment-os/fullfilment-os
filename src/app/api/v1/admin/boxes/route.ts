import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listBoxes, createBox } from "@/lib/services/boxes";

/**
 * GET /api/v1/admin/boxes
 * Auth: Bearer <token>, staff (read-only for WAREHOUSE, full access
 * comes from RLS on write endpoints — see below)
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listBoxes(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/admin/boxes
 * Auth: Bearer <token>, ADMIN only (enforced by RLS — a WAREHOUSE
 * token gets a real 400 from the database, not just a UI restriction)
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.name || !body.lengthCm || !body.widthCm || !body.heightCm || !body.maxWeightKg) {
    return apiError("name, lengthCm, widthCm, heightCm, and maxWeightKg are required", 400, "invalid_request");
  }

  const { data, error } = await createBox(authResult.auth.supabase, {
    name: body.name,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    maxWeightKg: body.maxWeightKg,
    costJpy: body.costJpy ?? 0,
    active: body.active ?? true,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
