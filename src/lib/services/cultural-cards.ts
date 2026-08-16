import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type CulturalCardCategory =
  | "OMAMORI_MEANINGS" | "REGIONAL_SPECIALTIES" | "SEASONAL_PACKAGING" | "LIMITED_EDITION_COLLABORATIONS"
  | "TRADITIONAL_MATERIALS" | "PRODUCT_USAGE_CONVENTIONS" | "JAPANESE_SIZING" | "COLLECTOR_TERMINOLOGY" | "GIFT_ETIQUETTE";

export interface CulturalExplanationCard {
  id: string;
  category: CulturalCardCategory;
  title: string;
  explanation_pt: string;
  explanation_en: string | null;
  created_at: string;
}

/** Section 33's reusable card library — staff-curated, publicly browsable to any authenticated user. */
export async function listAllCards(supabase: SupabaseClient): Promise<CulturalExplanationCard[]> {
  const { data } = await supabase
    .from("cultural_explanation_cards")
    .select("*")
    .order("category", { ascending: true })
    .returns<CulturalExplanationCard[]>();

  return data ?? [];
}

/** The cards attached to one specific product — what a customer actually sees on a product's page. */
export async function getCardsForProduct(supabase: SupabaseClient, productId: string): Promise<CulturalExplanationCard[]> {
  const { data } = await supabase
    .from("product_cultural_cards")
    .select("cultural_explanation_cards(*)")
    .eq("product_id", productId)
    .returns<{ cultural_explanation_cards: CulturalExplanationCard }[]>();

  return (data ?? []).map((row) => row.cultural_explanation_cards).filter(Boolean);
}

export async function createCard(
  supabase: SupabaseClient,
  createdBy: string,
  input: { category: CulturalCardCategory; title: string; explanationPt: string; explanationEn?: string }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("cultural_explanation_cards")
    .insert({
      category: input.category,
      title: input.title,
      explanation_pt: input.explanationPt,
      explanation_en: input.explanationEn || null,
      created_by: createdBy,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function attachCardToProduct(
  supabase: SupabaseClient,
  productId: string,
  cardId: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("product_cultural_cards").insert({ product_id: productId, card_id: cardId });
  return { data: null, error: error?.message ?? null };
}

export async function detachCardFromProduct(
  supabase: SupabaseClient,
  productId: string,
  cardId: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("product_cultural_cards").delete().eq("product_id", productId).eq("card_id", cardId);
  return { data: null, error: error?.message ?? null };
}
