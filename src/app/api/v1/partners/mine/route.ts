import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getMyPartners } from "@/lib/services/white-label-partners";

/** GET /api/v1/partners/mine — Auth: Bearer <token>. The caller's own partner memberships. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const partners = await getMyPartners(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(partners);
}
