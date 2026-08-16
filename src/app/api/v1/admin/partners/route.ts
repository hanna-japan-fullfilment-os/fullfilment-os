import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createPartner, listAllPartners } from "@/lib/services/white-label-partners";

/** GET /api/v1/admin/partners — staff only. Module 66 — Section 47. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const partners = await listAllPartners(authResult.auth.supabase);
  return apiSuccess(partners);
}

/**
 * POST /api/v1/admin/partners
 * staff only (RLS-enforced write; revenue_share_rate itself is
 * further admin-only via a database trigger, verified live).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.partnerName || !body.partnerType || !body.contactEmail) {
    return apiError("partnerName, partnerType, and contactEmail are required", 400, "invalid_request");
  }

  const { data, error } = await createPartner(authResult.auth.supabase, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
