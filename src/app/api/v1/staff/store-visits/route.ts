import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listActiveStoreVisitRequestsForStaff } from "@/lib/services/store-visit-concierge";

/** GET /api/v1/staff/store-visits — staff only. Every active (non-terminal) request. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const requests = await listActiveStoreVisitRequestsForStaff(authResult.auth.supabase);
  return apiSuccess(requests);
}
