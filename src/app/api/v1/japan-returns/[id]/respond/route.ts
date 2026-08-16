import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { respondToReturnQuote } from "@/lib/services/japan-returns";

/**
 * POST /api/v1/japan-returns/:id/respond
 * Auth: Bearer <token> — RLS restricts to the quote's own owner, and
 * only while status is QUOTED (enforced in Postgres, verified live).
 * Body: { approve: boolean }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await respondToReturnQuote(authResult.auth.supabase, id, Boolean(body.approve));
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
