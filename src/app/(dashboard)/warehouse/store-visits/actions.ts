"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { confirmAvailability, recordFinding, uploadMedia } from "@/lib/services/store-visit-concierge";
import type { StoreVisitMedia } from "@/lib/services/store-visit-concierge";

export async function confirmAvailabilityAction(requestId: string, serviceFeeJpy: number): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await confirmAvailability(supabase, requestId, serviceFeeJpy);
  if (!result.error) revalidatePath(`/warehouse/store-visits/${requestId}`);
  return result;
}

export async function recordFindingAction(requestId: string, observedPriceJpy: number): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await recordFinding(supabase, requestId, observedPriceJpy);
  if (!result.error) revalidatePath(`/warehouse/store-visits/${requestId}`);
  return result;
}

export async function uploadMediaAction(
  requestId: string,
  input: { mediaType: StoreVisitMedia["media_type"]; mediaUrl: string; notes?: string }
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await uploadMedia(supabase, requestId, user.id, input);
  if (!result.error) revalidatePath(`/warehouse/store-visits/${requestId}`);
  return result;
}
