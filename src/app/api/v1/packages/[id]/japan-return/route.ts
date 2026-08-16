import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { requestReturnQuote, getQuoteForPackage } from "@/lib/services/japan-returns";

/** GET /api/v1/packages/:id/japan-return — Auth: Bearer <token>. Module 61 — Section 42. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const quote = await getQuoteForPackage(authResult.auth.supabase, id);
  return apiSuccess(quote);
}

/** POST /api/v1/packages/:id/japan-return — Auth: Bearer <token>. Requests a return evaluation. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data, error } = await requestReturnQuote(authResult.auth.supabase, id, authResult.auth.userId);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
