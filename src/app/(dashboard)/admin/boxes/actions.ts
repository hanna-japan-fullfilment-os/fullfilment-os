"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as boxesService from "@/lib/services/boxes";

export type { BoxInput } from "@/lib/services/boxes";

export async function createBox(input: boxesService.BoxInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await boxesService.createBox(supabase, input);
  if (!error) revalidatePath("/admin/boxes");
  return { error };
}

export async function updateBox(boxId: string, input: boxesService.BoxInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await boxesService.updateBox(supabase, boxId, input);
  if (!error) {
    revalidatePath("/admin/boxes");
    revalidatePath(`/admin/boxes/${boxId}`);
  }
  return { error };
}

export async function setBoxActive(boxId: string, active: boolean): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await boxesService.setBoxActive(supabase, boxId, active);
  if (!error) revalidatePath("/admin/boxes");
  return { error };
}

export async function deleteBox(boxId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await boxesService.deleteBox(supabase, boxId);
  if (!error) revalidatePath("/admin/boxes");
  return { error };
}
