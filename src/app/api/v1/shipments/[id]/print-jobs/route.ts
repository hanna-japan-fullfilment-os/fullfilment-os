import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { enqueuePrintJob, getPrintJobsForShipment } from "@/lib/services/print-jobs";

/**
 * GET /api/v1/shipments/:id/print-jobs
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const jobs = await getPrintJobsForShipment(authResult.auth.supabase, id);
  return apiSuccess(jobs);
}

/**
 * POST /api/v1/shipments/:id/print-jobs
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { documentType: "LABEL" | "PACKING_SLIP" }
 *
 * Enqueues a print job — see /local-print-agent for the standalone
 * script that actually turns this into a physical printout. Nothing in
 * this API (or the web app) can reach a printer on a warehouse LAN
 * directly.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (body.documentType !== "LABEL" && body.documentType !== "PACKING_SLIP") {
    return apiError('documentType must be "LABEL" or "PACKING_SLIP"', 400, "invalid_request");
  }

  const { error } = await enqueuePrintJob(authResult.auth.supabase, authResult.auth.userId, id, body.documentType);
  if (error) return apiError(error, 400);
  return apiSuccess({ queued: true }, 201);
}
