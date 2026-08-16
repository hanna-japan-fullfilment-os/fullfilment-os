import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { checkProductRestrictions } from "@/lib/services/product-restrictions";

/**
 * POST /api/v1/product-restrictions/check
 * Auth: Bearer <token>
 * Body: {
 *   hazards: { containsBattery?, isFood?, isCosmetic?, isLiquid?, isAerosol?,
 *              isAlcohol?, isPerfume?, isPlantProduct?, isAnimalProduct?,
 *              containsMagnet?, isDangerousGoods?, isMedication?, isSupplement?,
 *              isFlammable?, requiresSpecialDocumentation? },
 *   destinationCountry, description?, merchant?,
 *   weightG?, lengthCm?, widthCm?, heightCm?
 * }
 *
 * Module 27 — Section 7. Doesn't require an existing package or
 * product row — usable before any purchase commitment, exactly the
 * "before the customer pays" framing the source document asks for.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.hazards || !body.destinationCountry) {
    return apiError("hazards and destinationCountry are required", 400, "invalid_request");
  }

  const result = await checkProductRestrictions(authResult.auth.supabase, {
    hazards: body.hazards,
    destinationCountry: body.destinationCountry,
    description: body.description,
    merchant: body.merchant,
    weightG: body.weightG,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
  });

  return apiSuccess(result);
}
