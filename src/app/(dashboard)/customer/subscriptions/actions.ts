"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createSubscription } from "@/lib/services/subscription-replenishment";

export async function createSubscriptionAction(input: {
  productId: string;
  estimatedDurationDays: number;
  lastPurchaseDate: string;
  autoReplenishEnabled?: boolean;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createSubscription(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/subscriptions");
  return { error: result.error };
}
