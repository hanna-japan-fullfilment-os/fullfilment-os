import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getClaimResponseSla } from "@/lib/services/service-level-commitments";

/** GET /api/v1/claims/:id/response-sla — Auth: Bearer <token>. Real on-time/at-risk/missed status for a claim's first response. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const sla = await getClaimResponseSla(authResult.auth.supabase, id);
  return apiSuccess(sla);
}
