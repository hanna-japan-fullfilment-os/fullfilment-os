import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { startRoutineFromTemplate, listMyRoutines } from "@/lib/services/routine-shopping";

/** GET /api/v1/routines — Auth: Bearer <token>. The caller's own routines. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const routines = await listMyRoutines(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(routines);
}

/**
 * POST /api/v1/routines
 * Auth: Bearer <token>
 * Body: { templateId: string, name: string }
 *
 * Creates the routine and one personal_shopping_request per template
 * step, reusing Module 21's entire request pipeline.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.templateId || !body.name) return apiError("templateId and name are required", 400, "invalid_request");

  const { data, error } = await startRoutineFromTemplate(authResult.auth.supabase, authResult.auth.userId, body.templateId, body.name);
  if (error && !data) return apiError(error, 400);
  return apiSuccess(data, 201);
}
