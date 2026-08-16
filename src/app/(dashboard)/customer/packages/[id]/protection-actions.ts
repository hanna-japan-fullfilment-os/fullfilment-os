"use server";

import { createClient } from "@/lib/supabase/server";
import { selectProtectionTier, type ProtectionTierKey } from "@/lib/services/protection-tiers";

export async function selectTierAction(packageId: string, tierKey: ProtectionTierKey): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  return selectProtectionTier(supabase, packageId, user.id, tierKey);
}
