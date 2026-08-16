"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPartner, setRevenueShareRate } from "@/lib/services/white-label-partners";
import type { PartnerType } from "@/lib/services/white-label-partners";

export async function createPartnerAction(input: {
  partnerName: string;
  partnerType: PartnerType;
  contactEmail: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await createPartner(supabase, input);
  if (!result.error) revalidatePath("/admin/partners");
  return { error: result.error };
}

export async function setRevenueShareRateAction(partnerId: string, rate: number): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await setRevenueShareRate(supabase, partnerId, rate);
  if (!result.error) revalidatePath("/admin/partners");
  return result;
}
