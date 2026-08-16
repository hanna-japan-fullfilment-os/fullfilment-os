import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listActiveServiceRequestsForStaff } from "@/lib/services/service-marketplace";

/** GET /api/v1/staff/services — staff only. Every active (non-terminal) service request. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listActiveServiceRequestsForStaff(authResult.auth.supabase);
  return apiSuccess(requests);
}
