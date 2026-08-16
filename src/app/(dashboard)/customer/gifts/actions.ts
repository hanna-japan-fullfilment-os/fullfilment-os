"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as giftService from "@/lib/services/gift-concierge";

export type { GiftRequestInput } from "@/lib/services/gift-concierge";

export async function createGiftRequestAction(
  input: giftService.GiftRequestInput
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await giftService.createGiftRequest(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/gifts");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function getGiftSuggestionsAction(giftId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { reply: null, suggestions: [], mocked: false, error: "Not signed in" };

  const { data: gift } = await supabase.from("gift_requests").select("*").eq("id", giftId).single();
  if (!gift) return { reply: null, suggestions: [], mocked: false, error: "Gift request not found" };

  const { data: profile } = await supabase.from("profiles").select("country, state_province").eq("id", user.id).single();
  if (!profile?.country) {
    return { reply: null, suggestions: [], mocked: false, error: "Add a destination country to your profile first" };
  }

  return giftService.getGiftSuggestions(supabase, gift, profile.country, profile.state_province || undefined);
}

export async function selectGiftSuggestionAction(
  giftId: string,
  suggestion: Parameters<typeof giftService.createRequestFromGiftSuggestion>[3]
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await giftService.createRequestFromGiftSuggestion(supabase, user.id, giftId, suggestion);
  if (!result.error) revalidatePath(`/customer/gifts/${giftId}`);
  return { error: result.error };
}
