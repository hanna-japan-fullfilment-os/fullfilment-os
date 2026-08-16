"use server";

import { createClient } from "@/lib/supabase/server";
import { analyzeListing } from "@/lib/services/listing-analyzer";
import { createShoppingRequest } from "@/lib/services/personal-shopping";
import type { ListingAnalysis } from "@/lib/services/listing-analyzer";

export async function analyzeListingAction(listingUrl?: string, listingText?: string): Promise<ListingAnalysis> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      translatedSummary: null,
      condition: null,
      redFlags: [],
      sellerRestrictions: null,
      cancellationRules: null,
      domesticShippingJpy: null,
      auctionTimeRemaining: null,
      returnsAccepted: null,
      authenticityConcerns: null,
      mocked: false,
      error: "Not signed in",
    };
  }

  return analyzeListing(listingUrl, listingText);
}

/**
 * Same composability pattern as the AI concierge (Module 26) — turns
 * an analyzed listing directly into a real request, reusing Module
 * 21's existing service rather than a parallel implementation.
 */
export async function createRequestFromListing(
  listingUrl: string | undefined,
  summary: string
): Promise<{ error: string | null; requestId: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", requestId: null };

  const result = await createShoppingRequest(supabase, user.id, {
    description: summary.slice(0, 500),
    productUrl: listingUrl || undefined,
  });

  return { error: result.error, requestId: result.data?.id ?? null };
}
