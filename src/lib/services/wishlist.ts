import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export interface WishlistItem {
  id: string;
  customer_id: string;
  product_id: string | null;
  external_url: string | null;
  external_name: string | null;
  description: string | null;
  target_price_jpy: number | null;
  notify_on_restock: boolean;
  notify_on_price_drop: boolean;
  notes: string | null;
  created_at: string;
}

export interface WishlistItemInput {
  productId?: string;
  externalUrl?: string;
  externalName?: string;
  description?: string;
  targetPriceJpy?: number;
  notifyOnRestock?: boolean;
  notifyOnPriceDrop?: boolean;
  notes?: string;
}

export async function listWishlist(supabase: SupabaseClient, customerId: string): Promise<ServiceResult<WishlistItem[]>> {
  const { data, error } = await supabase
    .from("wishlist_items")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<WishlistItem[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function addToWishlist(
  supabase: SupabaseClient,
  customerId: string,
  input: WishlistItemInput
): Promise<ServiceResult<{ id: string }>> {
  if (!input.productId && !input.externalName && !input.externalUrl) {
    return { data: null, error: "Provide a product, or at least a name or link" };
  }

  const { data, error } = await supabase
    .from("wishlist_items")
    .insert({
      customer_id: customerId,
      product_id: input.productId || null,
      external_url: input.externalUrl || null,
      external_name: input.externalName || null,
      description: input.description || null,
      target_price_jpy: input.targetPriceJpy ?? null,
      notify_on_restock: input.notifyOnRestock ?? false,
      notify_on_price_drop: input.notifyOnPriceDrop ?? false,
      notes: input.notes || null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

/**
 * RLS ("wishlist_items: customer full access to own") enforces this
 * only affects the caller's own rows — no status-gating concern here,
 * a wishlist item has no lifecycle to get subtly wrong.
 */
export async function removeFromWishlist(supabase: SupabaseClient, itemId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("wishlist_items").delete().eq("id", itemId);
  return { data: null, error: error?.message ?? null };
}
