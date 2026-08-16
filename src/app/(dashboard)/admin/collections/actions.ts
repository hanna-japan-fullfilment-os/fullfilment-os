"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as collectionsService from "@/lib/services/collections";

export type { CollectionInput, CollectionItemInput } from "@/lib/services/collections";

export async function createCollection(input: collectionsService.CollectionInput): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await collectionsService.createCollection(supabase, user.id, input);
  if (!result.error) revalidatePath("/admin/collections");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function updateCollection(
  collectionId: string,
  input: Partial<collectionsService.CollectionInput>
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await collectionsService.updateCollection(supabase, collectionId, input);
  if (!result.error) {
    revalidatePath("/admin/collections");
    revalidatePath(`/admin/collections/${collectionId}`);
  }
  return result;
}

export async function addCollectionItem(
  collectionId: string,
  input: collectionsService.CollectionItemInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await collectionsService.addCollectionItem(supabase, collectionId, input);
  if (!result.error) revalidatePath(`/admin/collections/${collectionId}`);
  return { error: result.error };
}

export async function removeCollectionItem(collectionId: string, itemId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await collectionsService.removeCollectionItem(supabase, itemId);
  if (!result.error) revalidatePath(`/admin/collections/${collectionId}`);
  return result;
}
