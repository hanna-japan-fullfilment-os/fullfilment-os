import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getInspectionSla } from "@/lib/services/service-level-commitments";

/** GET /api/v1/packages/:id/inspection-sla — Auth: Bearer <token>. Real on-time/at-risk/missed status for this package's detailed inspection, if any. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const sla = await getInspectionSla(authResult.auth.supabase, id);
  return apiSuccess(sla);
}
