import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createShippingLabel, getSignedDocumentUrl } from "@/lib/services/labels-service";

/**
 * POST /api/v1/shipments/:id/label
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * The highest-stakes endpoint in this API — see
 * src/lib/services/labels-service.ts. Requires the shipment to be PAID,
 * have a complete customer address, and a customs declaration with
 * needs_manual_review = false (enforced again at the database level
 * inside mark_label_created, not just here).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await createShippingLabel(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ created: true });
}

/**
 * GET /api/v1/shipments/:id/label
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Returns short-lived signed URLs for the label and packing slip PDFs
 * (the storage bucket is private) — regenerated on every call rather
 * than cached, since a signed URL expires after an hour.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: shipment, error } = await authResult.auth.supabase
    .from("shipments")
    .select("tracking_number, label_url, packing_slip_url, api_status")
    .eq("id", id)
    .single();

  if (error || !shipment) return apiError("Shipment not found", 404);
  if (!shipment.tracking_number) return apiError("No label created for this shipment yet", 404);

  const [labelUrl, packingSlipUrl] = await Promise.all([
    shipment.label_url ? getSignedDocumentUrl(authResult.auth.supabase, shipment.label_url) : null,
    shipment.packing_slip_url ? getSignedDocumentUrl(authResult.auth.supabase, shipment.packing_slip_url) : null,
  ]);

  return apiSuccess({
    trackingNumber: shipment.tracking_number,
    mocked: shipment.api_status === "MOCKED",
    labelUrl,
    packingSlipUrl,
  });
}
