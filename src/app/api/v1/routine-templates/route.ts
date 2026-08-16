import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { listRoutineTemplates } from "@/lib/services/routine-shopping";

/** GET /api/v1/routine-templates — Auth: Bearer <token>. Module 49 — Section 30. */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const templates = await listRoutineTemplates(authResult.auth.supabase);
  return apiSuccess(templates);
}
