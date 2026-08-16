import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getInspectionsForPackage, recordInspection } from "@/lib/services/inspection";

/**
 * GET /api/v1/staff/packages/:id/inspections
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Full inspection history for a package, newest first.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const inspections = await getInspectionsForPackage(authResult.auth.supabase, id);
  return apiSuccess(inspections);
}

/**
 * POST /api/v1/staff/packages/:id/inspections
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { tier, checklist, videoUrl?, overallResult, notes?, feeJpy? }
 *
 * Append-only — records a new inspection rather than editing a
 * previous one. Automatically emails the customer and syncs the
 * package's summary inspection_result/inspection_notes fields.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.tier || !body.checklist || !body.overallResult) {
    return apiError("tier, checklist, and overallResult are required", 400, "invalid_request");
  }

  const { data, error } = await recordInspection(authResult.auth.supabase, authResult.auth.userId, id, {
    tier: body.tier,
    checklist: body.checklist,
    videoUrl: body.videoUrl,
    overallResult: body.overallResult,
    notes: body.notes,
    feeJpy: body.feeJpy,
  });

  if (error) return apiError(error, 400);
  return apiSuccess(data, 201);
}
