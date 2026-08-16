import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createBusinessAccount, listMyBusinessAccounts } from "@/lib/services/b2b-accounts";

/** GET /api/v1/business-accounts — Auth: Bearer <token>. Module 64 — Section 45. The caller's own accounts. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const accounts = await listMyBusinessAccounts(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(accounts);
}

/**
 * POST /api/v1/business-accounts
 * Auth: Bearer <token>
 * Body: { companyName, businessType, taxId? }
 *
 * Creates the account and adds the caller as its first OWNER atomically.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.companyName || !body.businessType) return apiError("companyName and businessType are required", 400, "invalid_request");

  const { data, error } = await createBusinessAccount(authResult.auth.supabase, body);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
