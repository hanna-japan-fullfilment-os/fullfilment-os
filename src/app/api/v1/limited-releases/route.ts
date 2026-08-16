import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listReleases } from "@/lib/services/limited-releases";

/** GET /api/v1/limited-releases — Auth: Bearer <token>. Module 69 — Section 50. Every release (launch calendar). */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const releases = await listReleases(authResult.auth.supabase);
  return apiSuccess(releases);
}
