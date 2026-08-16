import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { startServiceCheckout } from "@/lib/services/service-marketplace";

const SERVICE_TYPE_LABELS: Record<string, string> = {
  AUTHENTICATION: "Authentication", ELECTRONICS_TESTING: "Electronics testing", CLOTHING_MEASUREMENTS: "Clothing measurements",
  SNEAKER_CONDITION_INSPECTION: "Sneaker condition inspection", WATCH_INSPECTION: "Watch inspection",
  BEAUTY_INGREDIENT_ANALYSIS: "Beauty ingredient analysis", COLLECTIBLE_GRADING_PREPARATION: "Collectible grading preparation",
  JAPANESE_WARRANTY_REGISTRATION: "Japanese warranty registration", ENGRAVING: "Engraving", GIFT_WRAPPING: "Gift wrapping",
  REPAIR: "Repair", CLEANING: "Cleaning", PROFESSIONAL_PHOTOGRAPHY: "Professional photography",
};

/** POST /api/v1/services/:id/checkout — Auth: Bearer <token>. Starts real Stripe checkout for the confirmed price. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: req } = await authResult.auth.supabase.from("service_requests").select("*").eq("id", id).single();
  if (!req) return apiError("Request not found", 404);

  const origin = request.nextUrl.origin;
  const checkout = await startServiceCheckout(req, SERVICE_TYPE_LABELS[req.service_type] ?? req.service_type, origin);
  if (checkout.error) return apiError(checkout.error, 400);
  return apiSuccess({ checkoutUrl: checkout.checkoutUrl, mocked: checkout.mocked });
}
