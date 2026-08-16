import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listProducts, createProduct } from "@/lib/services/products";

/**
 * GET /api/v1/products?q=pokemon
 * Auth: Bearer <token>, staff
 *
 * Without q, returns the first 100 products; with q, fuzzy-matches by
 * name (does not search aliases — for that, see the staff receiving
 * flow's product-matching widget logic in matchProductByName).
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const q = new URL(request.url).searchParams.get("q") ?? undefined;
  const { data, error } = await listProducts(authResult.auth.supabase, q);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/products
 * Auth: Bearer <token>, staff (WAREHOUSE or ADMIN — RLS allows both to
 * insert, matching the spec's "staff can add new items on the fly")
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.name) return apiError("name is required", 400, "invalid_request");

  const { id, error } = await createProduct(authResult.auth.supabase, {
    name: body.name,
    category: body.category,
    hsCode: body.hsCode,
    customsDescription: body.customsDescription,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    weightG: body.weightG,
    fragile: body.fragile ?? false,
    countryOfOrigin: body.countryOfOrigin,
    declaredValueJpyDefault: body.declaredValueJpyDefault,
    sku: body.sku,
    barcode: body.barcode,
    brand: body.brand,
    containsBattery: body.containsBattery ?? false,
    batteryType: body.batteryType,
    isFood: body.isFood ?? false,
    isCosmetic: body.isCosmetic ?? false,
    isLiquid: body.isLiquid ?? false,
    isAerosol: body.isAerosol ?? false,
    isAlcohol: body.isAlcohol ?? false,
    isPerfume: body.isPerfume ?? false,
    isPlantProduct: body.isPlantProduct ?? false,
    isAnimalProduct: body.isAnimalProduct ?? false,
    containsMagnet: body.containsMagnet ?? false,
    isDangerousGoods: body.isDangerousGoods ?? false,
    dangerousGoodsClass: body.dangerousGoodsClass,
    isMedication: body.isMedication ?? false,
    isSupplement: body.isSupplement ?? false,
    isFlammable: body.isFlammable ?? false,
    requiresSpecialDocumentation: body.requiresSpecialDocumentation ?? false,
    specialDocumentationNotes: body.specialDocumentationNotes,
    isTemperatureSensitive: body.isTemperatureSensitive ?? false,
    isPerishable: body.isPerishable ?? false,
    isHighCounterfeitRiskCategory: body.isHighCounterfeitRiskCategory ?? false,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ id }, 201);
}
