import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getProductById, updateProduct, deleteProduct } from "@/lib/services/products";

/** GET /api/v1/products/:id — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const product = await getProductById(authResult.auth.supabase, id);
  if (!product) return apiError("Product not found", 404);
  return apiSuccess(product);
}

/** PATCH /api/v1/products/:id — Auth: Bearer <token>, staff */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.name) return apiError("name is required", 400, "invalid_request");

  const { error } = await updateProduct(authResult.auth.supabase, id, {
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
  return apiSuccess({ updated: true });
}

/**
 * DELETE /api/v1/products/:id
 * Auth: Bearer <token>, ADMIN only (RLS-enforced — a WAREHOUSE token
 * gets a real database rejection, not just a UI restriction)
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await deleteProduct(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ deleted: true });
}
