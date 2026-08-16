"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createCreatorCollection, addCollectionItem } from "@/lib/services/collections";
import type { CollectionItemInput } from "@/lib/services/collections";

export async function createCreatorCollectionAction(input: {
  title: string;
  slug: string;
  description?: string;
  isPublished: boolean;
}): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await createCreatorCollection(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/creator");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function addItemAction(collectionId: string, input: CollectionItemInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await addCollectionItem(supabase, collectionId, input);
  if (!result.error) revalidatePath(`/customer/creator/${collectionId}`);
  return result;
}
