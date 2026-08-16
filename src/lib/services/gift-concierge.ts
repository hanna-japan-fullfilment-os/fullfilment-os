import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { askConcierge, enrichSuggestionsWithLandedCost, type ConciergeSuggestion } from "@/lib/concierge";
import { createShoppingRequest } from "./personal-shopping";

export type GiftRequestStatus = "PLANNING" | "SOURCING" | "READY_TO_SEND" | "SENT" | "CANCELLED";

export interface GiftRequest {
  id: string;
  customer_id: string;
  recipient_name: string;
  occasion: string | null;
  budget_brl: number | null;
  interests: string | null;
  target_delivery_date: string | null;
  preferred_style: string | null;
  recipient_delivery_address: string | null;
  gift_wrapping: boolean;
  personalized_card_text: string | null;
  story_card_requested: boolean;
  direct_delivery: boolean;
  video_reveal_requested: boolean;
  gift_receipt: boolean;
  scheduled_shipment_date: string | null;
  status: GiftRequestStatus;
  created_at: string;
}

export interface GiftRequestInput {
  recipientName: string;
  occasion?: string;
  budgetBrl?: number;
  interests?: string;
  targetDeliveryDate?: string;
  preferredStyle?: string;
  recipientDeliveryAddress?: string;
  giftWrapping?: boolean;
  personalizedCardText?: string;
  storyCardRequested?: boolean;
  directDelivery?: boolean;
  videoRevealRequested?: boolean;
  giftReceipt?: boolean;
  scheduledShipmentDate?: string;
}

export async function createGiftRequest(
  supabase: SupabaseClient,
  customerId: string,
  input: GiftRequestInput
): Promise<ServiceResult<{ id: string }>> {
  if (!input.recipientName.trim()) {
    return { data: null, error: "A recipient name is required" };
  }

  const { data, error } = await supabase
    .from("gift_requests")
    .insert({
      customer_id: customerId,
      recipient_name: input.recipientName,
      occasion: input.occasion || null,
      budget_brl: input.budgetBrl ?? null,
      interests: input.interests || null,
      target_delivery_date: input.targetDeliveryDate || null,
      preferred_style: input.preferredStyle || null,
      recipient_delivery_address: input.recipientDeliveryAddress || null,
      gift_wrapping: input.giftWrapping ?? false,
      personalized_card_text: input.personalizedCardText || null,
      story_card_requested: input.storyCardRequested ?? false,
      direct_delivery: input.directDelivery ?? false,
      video_reveal_requested: input.videoRevealRequested ?? false,
      gift_receipt: input.giftReceipt ?? false,
      scheduled_shipment_date: input.scheduledShipmentDate || null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyGiftRequests(supabase: SupabaseClient, customerId: string): Promise<GiftRequest[]> {
  const { data } = await supabase
    .from("gift_requests")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<GiftRequest[]>();

  return data ?? [];
}

/**
 * "Hanna finds suitable products" — composes Module 26/34's real AI
 * concierge directly (a well-crafted gift-context message built from
 * the structured fields the customer already provided), not a
 * separate search implementation, and enriches with the exact same
 * landed-cost function the concierge chat itself uses.
 */
export async function getGiftSuggestions(
  supabase: SupabaseClient,
  gift: GiftRequest,
  destinationCountry: string,
  destinationState?: string
): Promise<{ reply: string | null; suggestions: ConciergeSuggestion[]; mocked: boolean; error?: string }> {
  const parts = [`I'm looking for a gift for ${gift.recipient_name}`];
  if (gift.occasion) parts.push(`for their ${gift.occasion}`);
  if (gift.interests) parts.push(`. They're interested in: ${gift.interests}`);
  if (gift.budget_brl) parts.push(`. My budget is around R$${gift.budget_brl.toFixed(2)} landed cost`);
  if (gift.preferred_style) parts.push(`. I'd like something with a ${gift.preferred_style} style`);
  parts.push(". Please suggest a few real options from Japan.");

  const message = parts.join("");

  const result = await askConcierge(message, []);

  if (result.suggestions.length > 0) {
    const enriched = await enrichSuggestionsWithLandedCost(supabase, result.suggestions, destinationCountry, destinationState);
    return { ...result, suggestions: enriched };
  }

  return result;
}

/**
 * Once a product is chosen, it becomes an ordinary
 * personal_shopping_request through Module 21's real pipeline —
 * tagged with which gift request it belongs to, same reuse pattern as
 * Module 49's routine_id and Module 50's subscription tagging.
 */
export async function createRequestFromGiftSuggestion(
  supabase: SupabaseClient,
  customerId: string,
  giftRequestId: string,
  suggestion: ConciergeSuggestion
): Promise<ServiceResult<{ id: string }>> {
  const result = await createShoppingRequest(supabase, customerId, {
    description: suggestion.productName,
    productUrl: suggestion.url || undefined,
    budgetJpy: suggestion.estimatedPriceJpy || undefined,
    giftRequestId,
  });

  if (result.error) return { data: null, error: result.error };

  await supabase.from("gift_requests").update({ status: "SOURCING" }).eq("id", giftRequestId);

  return { data: { id: result.data!.id }, error: null };
}
