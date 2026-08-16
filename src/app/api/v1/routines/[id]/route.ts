import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getRoutineDetail, getRoutineIngredientCompatibility } from "@/lib/services/routine-shopping";

/**
 * GET /api/v1/routines/:id
 * Auth: Bearer <token> — RLS restricts to the routine's own owner.
 *
 * Returns step statuses, the real running landed-cost total (Module
 * 23/41), and any ingredient-compatibility issues found among steps
 * that already have an identified product (Module 48's logic).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const [detail, compatibilityIssues] = await Promise.all([
    getRoutineDetail(authResult.auth.supabase, id),
    getRoutineIngredientCompatibility(authResult.auth.supabase, authResult.auth.userId, id),
  ]);

  return apiSuccess({ ...detail, compatibilityIssues });
}
