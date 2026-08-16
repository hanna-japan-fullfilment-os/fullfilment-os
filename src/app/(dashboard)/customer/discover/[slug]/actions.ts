"use server";

import { createClient } from "@/lib/supabase/server";
import { createShoppingRequest } from "@/lib/services/personal-shopping";

export async function requestCollectionItemAction(
  collectionId: string,
  itemDescription: string,
  productUrl?: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createShoppingRequest(supabase, user.id, {
    description: itemDescription,
    productUrl,
    referringCollectionId: collectionId,
  });

  return { error: result.error };
}
