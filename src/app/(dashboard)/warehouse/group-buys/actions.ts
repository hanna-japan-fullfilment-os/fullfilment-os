"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as groupBuyService from "@/lib/services/group-buy";

export async function createCampaignAction(
  input: Parameters<typeof groupBuyService.createCampaign>[2]
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await groupBuyService.createCampaign(supabase, user.id, input);
  if (!result.error) revalidatePath("/warehouse/group-buys");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function finalizeCampaignAction(
  campaignId: string,
  outcome: "FINALIZED" | "CANCELLED"
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await groupBuyService.finalizeCampaign(supabase, campaignId, outcome);
  if (!result.error) revalidatePath("/warehouse/group-buys");
  return result;
}
