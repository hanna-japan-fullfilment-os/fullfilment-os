import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { searchCustomers } from "@/lib/services/warehouse";

/**
 * GET /api/v1/staff/customers?q=maria
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Searches by name, email, or warehouse code — same lookup the web
 * app's receiving flow uses.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (!q.trim()) return apiError("Missing required query param: q", 400, "invalid_request");

  const results = await searchCustomers(authResult.auth.supabase, q);
  return apiSuccess(results);
}
