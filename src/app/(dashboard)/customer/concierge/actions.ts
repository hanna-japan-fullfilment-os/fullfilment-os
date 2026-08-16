"use server";

import { createClient } from "@/lib/supabase/server";
import { askConcierge, enrichSuggestionsWithLandedCost, type ConciergeMessage, type ConciergeSuggestion } from "@/lib/concierge";
import { createShoppingRequest } from "@/lib/services/personal-shopping";

export async function askConciergeAction(
  message: string,
  conversationHistory: ConciergeMessage[],
  imageBase64?: string,
  imageMediaType?: string
): Promise<{ reply: string | null; suggestions: ConciergeSuggestion[]; mocked: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { reply: null, suggestions: [], mocked: false, error: "Not signed in" };

  const result = await askConcierge(message, conversationHistory, imageBase64, imageMediaType);

  if (result.suggestions.length > 0) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("country, state_province")
      .eq("id", user.id)
      .single();

    if (profile?.country) {
      const enriched = await enrichSuggestionsWithLandedCost(
        supabase,
        result.suggestions,
        profile.country,
        profile.state_province || undefined
      );
      return { ...result, suggestions: enriched };
    }
  }

  return result;
}

/**
 * Section 6: "Place approved products into the personal-shopping
 * quotation" — turns a concierge suggestion directly into a real
 * request, reusing Module 21's existing service rather than a
 * parallel implementation.
 */
export async function createRequestFromSuggestion(
  suggestion: ConciergeSuggestion
): Promise<{ error: string | null; requestId: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", requestId: null };

  const description = suggestion.notes
    ? `${suggestion.productName} — ${suggestion.notes}`
    : suggestion.productName;

  const result = await createShoppingRequest(supabase, user.id, {
    description,
    productUrl: suggestion.url || undefined,
    budgetJpy: suggestion.estimatedPriceJpy ?? undefined,
  });

  return { error: result.error, requestId: result.data?.id ?? null };
}
