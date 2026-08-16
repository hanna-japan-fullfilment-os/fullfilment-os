import type { SupabaseClient } from "@supabase/supabase-js";
import type { Product } from "@/lib/types";
import type { ServiceResult } from "./packages";

export async function listProducts(supabase: SupabaseClient, query?: string): Promise<ServiceResult<Product[]>> {
  let q = supabase.from("products").select("*").order("name").limit(100);
  if (query?.trim()) q = q.ilike("name", `%${query.trim()}%`);
  const { data, error } = await q.returns<Product[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

/**
 * Searches both the canonical product name AND every alias ever
 * recorded (the "Customs Description Library" — however a customer or
 * staff member phrased something in the past). This is what makes
 * matching get smarter over time instead of only ever matching the
 * catalog's own wording.
 */
export async function matchProductByName(supabase: SupabaseClient, query: string): Promise<Product[]> {
  const q = query.trim();
  if (!q) return [];

  const [byName, byAlias] = await Promise.all([
    supabase.from("products").select("*").ilike("name", `%${q}%`).order("name").limit(10).returns<Product[]>(),
    supabase.from("product_aliases").select("products(*)").ilike("alias_text", `%${q}%`).limit(10),
  ]);

  const results = new Map<string, Product>();
  for (const p of byName.data ?? []) results.set(p.id, p);
  for (const row of byAlias.data ?? []) {
    const product = Array.isArray(row.products) ? row.products[0] : row.products;
    if (product) results.set((product as Product).id, product as Product);
  }

  return Array.from(results.values()).slice(0, 10);
}

export async function saveProductAlias(
  supabase: SupabaseClient,
  userId: string | null,
  productId: string,
  aliasText: string
): Promise<{ error: string | null }> {
  const trimmed = aliasText.trim();
  if (!trimmed) return { error: null };

  // Not an error if this fails — it's a nice-to-have that improves
  // future matching. Also silently no-ops on the unique
  // (product_id, lower(alias_text)) conflict.
  await supabase
    .from("product_aliases")
    .insert({ product_id: productId, alias_text: trimmed, created_by: userId })
    .select()
    .maybeSingle();

  return { error: null };
}

export async function getProductById(supabase: SupabaseClient, productId: string): Promise<Product | null> {
  const { data } = await supabase.from("products").select("*").eq("id", productId).single<Product>();
  return data ?? null;
}

export interface ProductInput {
  name: string;
  category?: string;
  hsCode?: string;
  customsDescription?: string;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  weightG?: number;
  fragile: boolean;
  countryOfOrigin?: string;
  declaredValueJpyDefault?: number;
  sku?: string;
  barcode?: string;
  brand?: string;
  containsBattery: boolean;
  batteryType?: string;
  isFood: boolean;
  isCosmetic: boolean;
  isLiquid: boolean;
  isAerosol: boolean;
  isAlcohol: boolean;
  isPerfume: boolean;
  isPlantProduct: boolean;
  isAnimalProduct: boolean;
  containsMagnet: boolean;
  isDangerousGoods: boolean;
  dangerousGoodsClass?: string;
  isMedication: boolean;
  isSupplement: boolean;
  isFlammable: boolean;
  requiresSpecialDocumentation: boolean;
  specialDocumentationNotes?: string;
  isTemperatureSensitive: boolean;
  isPerishable: boolean;
  isHighCounterfeitRiskCategory: boolean;
}

function toProductRow(input: ProductInput) {
  return {
    name: input.name,
    category: input.category || null,
    hs_code: input.hsCode || null,
    customs_description: input.customsDescription || null,
    length_cm: input.lengthCm ?? null,
    width_cm: input.widthCm ?? null,
    height_cm: input.heightCm ?? null,
    weight_g: input.weightG ?? null,
    fragile: input.fragile,
    country_of_origin: input.countryOfOrigin || null,
    declared_value_jpy_default: input.declaredValueJpyDefault ?? null,
    sku: input.sku || null,
    barcode: input.barcode || null,
    brand: input.brand || null,
    contains_battery: input.containsBattery,
    battery_type: input.batteryType || null,
    is_food: input.isFood,
    is_cosmetic: input.isCosmetic,
    is_liquid: input.isLiquid,
    is_aerosol: input.isAerosol,
    is_alcohol: input.isAlcohol,
    is_perfume: input.isPerfume,
    is_plant_product: input.isPlantProduct,
    is_animal_product: input.isAnimalProduct,
    contains_magnet: input.containsMagnet,
    is_dangerous_goods: input.isDangerousGoods,
    dangerous_goods_class: input.dangerousGoodsClass || null,
    is_medication: input.isMedication,
    is_supplement: input.isSupplement,
    is_flammable: input.isFlammable,
    requires_special_documentation: input.requiresSpecialDocumentation,
    special_documentation_notes: input.specialDocumentationNotes || null,
    is_temperature_sensitive: input.isTemperatureSensitive,
    is_perishable: input.isPerishable,
    is_high_counterfeit_risk_category: input.isHighCounterfeitRiskCategory,
  };
}

export async function createProduct(
  supabase: SupabaseClient,
  input: ProductInput
): Promise<{ error: string | null; id: string | null }> {
  const { data, error } = await supabase.from("products").insert(toProductRow(input)).select("id").single();
  if (error) return { error: error.message, id: null };
  return { error: null, id: data.id };
}

export async function updateProduct(
  supabase: SupabaseClient,
  productId: string,
  input: ProductInput
): Promise<{ error: string | null }> {
  const { error } = await supabase.from("products").update(toProductRow(input)).eq("id", productId);
  return { error: error?.message ?? null };
}

/**
 * RLS ("products: admin delete") rejects this for non-admins — a
 * WAREHOUSE user can grow the catalog but not prune it, since removing
 * a product out from under packages that reference it (product_id set
 * to null via ON DELETE SET NULL) is a more consequential mistake than
 * an accidental duplicate entry.
 */
export async function deleteProduct(supabase: SupabaseClient, productId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("products").delete().eq("id", productId);
  return { error: error?.message ?? null };
}
