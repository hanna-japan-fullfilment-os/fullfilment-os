import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createReturnRequest, getReturnRequestForPackage, getOriginalPaymentContext } from "@/lib/services/returns-inside-japan";

/**
 * GET /api/v1/packages/:id/return-request
 * Auth: Bearer <token> — RLS restricts to the package's own owner.
 * Module 61 — Section 42.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const [returnRequest, paymentContext] = await Promise.all([
    getReturnRequestForPackage(authResult.auth.supabase, id),
    getOriginalPaymentContext(authResult.auth.supabase, id),
  ]);

  return apiSuccess({ returnRequest, ...paymentContext });
}

/** POST /api/v1/packages/:id/return-request — Auth: Bearer <token>. Starts a new return evaluation. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data, error } = await createReturnRequest(authResult.auth.supabase, id, authResult.auth.userId);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
