import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listProtectionTiers } from "@/lib/services/protection-tiers";

/** GET /api/v1/protection-tiers — Auth: Bearer <token>. Module 58 — Section 39. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const tiers = await listProtectionTiers(authResult.auth.supabase);
  return apiSuccess(tiers);
}
