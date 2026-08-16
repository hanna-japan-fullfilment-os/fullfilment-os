import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listMyCredits } from "@/lib/services/performance-guarantee-credits";

/** GET /api/v1/performance-guarantee-credits — Auth: Bearer <token>. Module 83 — Section 64. The caller's own credits, if any. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const credits = await listMyCredits(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(credits);
}
