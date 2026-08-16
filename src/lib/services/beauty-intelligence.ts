import type { SupabaseClient } from "@supabase/supabase-js";
import type { Product, Profile } from "@/lib/types";
import { checkProductRestrictions, type RestrictionCheckResult } from "./product-restrictions";

export interface SimilarOwnedProduct {
  packageId: string;
  productName: string;
}

export interface BeautyIntelligenceReport {
  productPurpose: string | null;
  skinTypeSuitable: boolean | null;
  hairTypeSuitable: boolean | null;
  ingredients: string[];
  allergenConflicts: string[];
  containsFragrance: boolean;
  fragranceConflict: boolean;
  productSize: string | null;
  expirationInfo: string | null;
  isRefillable: boolean;
  similarOwnedProducts: SimilarOwnedProduct[];
  restrictionCheck: RestrictionCheckResult | null;
  summary: string;
}

/**
 * Section 29's beauty-specific purchasing intelligence. "Because
 * Hanna is connected conceptually to BeautyDNA" — no real external
 * BeautyDNA system exists to integrate with, so this composes the
 * equivalent profile directly from Hanna's own schema (migration
 * 0069) rather than fabricating an integration. Reuses
 * is_cosmetic/is_perfume (Module 17) as the fragrance signal and
 * Module 27's checkProductRestrictions directly for "whether shipping
 * restrictions apply" — the same real-numbers-or-none composition
 * discipline as every other intelligence report this session (Smart
 * Box, the pre-purchase risk report, price intelligence).
 *
 * "Potential conflicts with products already owned" is deliberately
 * scoped to what's actually determinable from structured data —
 * shared allergens/fragrance and products in the same purpose
 * category among the customer's own past packages (a real query, not
 * a guess) — rather than fabricating pharmacological ingredient-
 * interaction claims (e.g. "retinol conflicts with vitamin C") this
 * build has no real ingredient-interaction database to back up.
 */
export async function getBeautyIntelligence(
  supabase: SupabaseClient,
  customerId: string,
  productId: string
): Promise<BeautyIntelligenceReport | null> {
  const [{ data: product }, { data: profile }] = await Promise.all([
    supabase.from("products").select("*").eq("id", productId).single<Product>(),
    supabase.from("profiles").select("*").eq("id", customerId).single<Profile>(),
  ]);

  if (!product) return null;

  const skinTypeSuitable =
    product.skin_type_suitability && product.skin_type_suitability.length > 0 && profile?.skin_type
      ? product.skin_type_suitability.some((s) => profile.skin_type!.toLowerCase().includes(s.toLowerCase()))
      : null;

  const hairTypeSuitable =
    product.hair_type_suitability && product.hair_type_suitability.length > 0 && profile?.hair_type
      ? product.hair_type_suitability.some((s) => profile.hair_type!.toLowerCase().includes(s.toLowerCase()))
      : null;

  const allergenConflicts =
    product.allergens && profile?.known_allergens
      ? product.allergens.filter((a) => profile.known_allergens!.some((k) => k.toLowerCase() === a.toLowerCase()))
      : [];

  const containsFragrance = Boolean(product.is_perfume);
  const fragranceConflict = containsFragrance && Boolean(profile?.avoid_fragrance);

  // "Products already owned" — a real query over the customer's own
  // past packages linked to a catalog product, not a fabricated list.
  const { data: ownedPackages } = await supabase
    .from("packages")
    .select("id, product_id, products(name, product_purpose)")
    .eq("customer_id", customerId)
    .not("product_id", "is", null)
    .neq("product_id", productId)
    .returns<{ id: string; product_id: string; products: { name: string; product_purpose: string | null } | null }[]>();

  const similarOwnedProducts: SimilarOwnedProduct[] = (ownedPackages ?? [])
    .filter((p) => product.product_purpose && p.products?.product_purpose === product.product_purpose)
    .map((p) => ({ packageId: p.id, productName: p.products!.name }));

  let restrictionCheck: RestrictionCheckResult | null = null;
  if (profile?.country) {
    restrictionCheck = await checkProductRestrictions(supabase, {
      hazards: {
        isCosmetic: product.is_cosmetic,
        isPerfume: product.is_perfume,
        isLiquid: product.is_liquid,
        isAerosol: product.is_aerosol,
        isAlcohol: product.is_alcohol,
        isFlammable: product.is_flammable,
      },
      destinationCountry: profile.country,
      description: product.name,
    });
  }

  const parts: string[] = [];
  if (skinTypeSuitable === true) parts.push(`This product is suitable for your ${profile!.skin_type} skin profile.`);
  else if (skinTypeSuitable === false) parts.push(`This product may not be a good match for your ${profile!.skin_type} skin profile.`);

  if (fragranceConflict) {
    parts.push("However, it contains fragrance, which you previously asked Hanna to avoid.");
  }
  if (allergenConflicts.length > 0) {
    parts.push(`It contains ${allergenConflicts.join(", ")}, which you've listed as an allergen.`);
  }
  if (similarOwnedProducts.length > 0) {
    parts.push(`You already have ${similarOwnedProducts.length} similar product(s) from Hanna — worth checking before buying another.`);
  }
  if (restrictionCheck && restrictionCheck.hasAnyBlocker) {
    const blockerNote =
      restrictionCheck.compatibleCarriers.length === 0
        ? "this may not be shippable to your destination with any of Hanna's carriers."
        : "shipping restrictions apply with some carriers — see details.";
    parts.push(`Shipping note: ${blockerNote}`);
  }
  if (parts.length === 0) parts.push("No specific concerns found based on your beauty profile.");

  return {
    productPurpose: product.product_purpose,
    skinTypeSuitable,
    hairTypeSuitable,
    ingredients: product.ingredients ?? [],
    allergenConflicts,
    containsFragrance,
    fragranceConflict,
    productSize: product.weight_g ? `${product.weight_g}g` : null,
    expirationInfo: product.expiration_info,
    isRefillable: product.is_refillable,
    similarOwnedProducts,
    restrictionCheck,
    summary: parts.join(" "),
  };
}
