import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { estimateDeliveryProbability } from "@/lib/services/delivery-promise";
import type { ShippingCarrier } from "@/lib/types";

/**
 * GET /api/v1/shipments/:id/delivery-estimate
 * Auth: Bearer <token> — RLS restricts to the shipment's own owner.
 *
 * Module 53 — Section 34. Real probability percentiles from real
 * completed-delivery history when there's enough of it (5+ samples);
 * an honestly-labeled carrier-stated range otherwise — never a
 * fabricated confidence number.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: shipment } = await authResult.auth.supabase
    .from("shipments")
    .select("carrier, shipped_at, weight_g, customer_id, profiles(country)")
    .eq("id", id)
    .single<{ carrier: ShippingCarrier; shipped_at: string | null; weight_g: number; customer_id: string; profiles: { country: string | null } | null }>();

  if (!shipment) return apiError("Shipment not found", 404);
  if (!shipment.profiles?.country) return apiError("No destination country on file for this shipment's customer", 400);

  const estimate = await estimateDeliveryProbability(authResult.auth.supabase, {
    carrier: shipment.carrier,
    alreadyShippedAt: shipment.shipped_at,
    weightG: shipment.weight_g,
    destinationCountry: shipment.profiles.country,
  });

  return apiSuccess(estimate);
}
