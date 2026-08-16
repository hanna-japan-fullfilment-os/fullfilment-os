"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface BrazilReferencePriceInput {
  productId?: string;
  productName: string;
  priceBrlLow: number;
  priceBrlHigh: number;
  sourceDescription?: string;
}

export async function createBrazilReferencePrice(
  input: BrazilReferencePriceInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase.from("brazil_reference_prices").insert({
    product_id: input.productId || null,
    product_name: input.productName,
    price_brl_low: input.priceBrlLow,
    price_brl_high: input.priceBrlHigh,
    source_description: input.sourceDescription || null,
    recorded_by: user.id,
    last_reviewed_at: new Date().toISOString().slice(0, 10),
  });

  if (!error) revalidatePath("/admin/brazil-reference-prices");
  return { error: error?.message ?? null };
}

export async function deleteBrazilReferencePrice(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.from("brazil_reference_prices").delete().eq("id", id);
  if (!error) revalidatePath("/admin/brazil-reference-prices");
  return { error: error?.message ?? null };
}
