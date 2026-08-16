"use server";

import { createClient } from "@/lib/supabase/server";
import { joinCampaign } from "@/lib/services/group-buy";

export async function joinCampaignAction(
  campaignId: string,
  quantity: number
): Promise<{ error: string | null; checkoutUrl: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", checkoutUrl: null };

  const origin = process.env.NEXT_PUBLIC_APP_URL || "https://fullfilment-os-blue.vercel.app";
  const result = await joinCampaign(
    supabase,
    campaignId,
    quantity,
    `${origin}/customer/group-buys?joined=true`,
    `${origin}/customer/group-buys`
  );

  return { error: result.error, checkoutUrl: result.data?.checkoutUrl ?? null };
}
