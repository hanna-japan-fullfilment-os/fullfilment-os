"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createRelease, openEntries, runDrawing } from "@/lib/services/limited-releases";

export async function createReleaseAction(input: {
  productName: string;
  description?: string;
  launchAt: string;
  entryDeadline: string;
  quantityAvailable: number;
  priceJpy: number;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createRelease(supabase, user.id, input);
  if (!result.error) revalidatePath("/warehouse/limited-releases");
  return { error: result.error };
}

export async function openEntriesAction(releaseId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await openEntries(supabase, releaseId);
  if (!result.error) revalidatePath("/warehouse/limited-releases");
  return result;
}

export async function runDrawingAction(releaseId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await runDrawing(supabase, releaseId);
  if (!result.error) revalidatePath("/warehouse/limited-releases");
  return result;
}
