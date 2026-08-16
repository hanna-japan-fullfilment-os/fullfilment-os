import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getFindingsForRequest } from "@/lib/services/sourcing-agent";

/** GET /api/v1/sourcing-requests/:id/findings — Auth: Bearer <token>, restricted to the request's own owner via RLS. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const findings = await getFindingsForRequest(authResult.auth.supabase, id);
  return apiSuccess(findings);
}
