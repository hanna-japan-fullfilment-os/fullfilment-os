"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as prohibitedItemsService from "@/lib/services/prohibited-items";

export type { ProhibitedItemInput } from "@/lib/services/prohibited-items";

export async function createProhibitedItem(
  input: prohibitedItemsService.ProhibitedItemInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await prohibitedItemsService.createProhibitedItem(supabase, user.id, input);
  if (!error) revalidatePath("/admin/prohibited-items");
  return { error };
}

export async function updateProhibitedItem(
  id: string,
  input: prohibitedItemsService.ProhibitedItemInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await prohibitedItemsService.updateProhibitedItem(supabase, id, input);
  if (!error) {
    revalidatePath("/admin/prohibited-items");
    revalidatePath(`/admin/prohibited-items/${id}`);
  }
  return { error };
}

export async function deleteProhibitedItem(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await prohibitedItemsService.deleteProhibitedItem(supabase, id);
  if (!error) revalidatePath("/admin/prohibited-items");
  return { error };
}
