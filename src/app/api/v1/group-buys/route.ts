import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listOpenCampaigns } from "@/lib/services/group-buy";

/** GET /api/v1/group-buys — Auth: Bearer <token>. Every open/minimum-met campaign. Module 45 — Section 26. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const campaigns = await listOpenCampaigns(authResult.auth.supabase);
  return apiSuccess(campaigns);
}
