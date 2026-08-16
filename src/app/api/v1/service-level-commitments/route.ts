import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listCommitments } from "@/lib/services/service-level-commitments";

/** GET /api/v1/service-level-commitments — Auth: Bearer <token>. Module 82 — Section 63. All five real, staff-editable commitment definitions. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const commitments = await listCommitments(authResult.auth.supabase);
  return apiSuccess(commitments);
}
