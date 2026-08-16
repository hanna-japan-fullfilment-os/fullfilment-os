import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listPendingReturnQuotes } from "@/lib/services/japan-returns";

/** GET /api/v1/staff/japan-returns — Auth: Bearer <token>, staff only. Requested/quoted returns awaiting action. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const quotes = await listPendingReturnQuotes(authResult.auth.supabase);
  return apiSuccess(quotes);
}
