"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as wishlistService from "@/lib/services/wishlist";

export type { WishlistItemInput } from "@/lib/services/wishlist";

export async function addToWishlist(input: wishlistService.WishlistItemInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await wishlistService.addToWishlist(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/wishlist");
  return { error: result.error };
}

export async function removeFromWishlist(itemId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await wishlistService.removeFromWishlist(supabase, itemId);
  if (!result.error) revalidatePath("/customer/wishlist");
  return result;
}
