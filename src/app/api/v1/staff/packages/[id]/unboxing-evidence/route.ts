import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createRecord } from "@/lib/services/unboxing-evidence";

/**
 * POST /api/v1/staff/packages/:id/unboxing-evidence
 * Auth: Bearer <token>, staff only.
 * Body: { inspectionId? }
 *
 * Module 59 — Section 40. Starts a new unboxing evidence record.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const { data, error } = await createRecord(authResult.auth.supabase, id, authResult.auth.userId, body.inspectionId);
  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
