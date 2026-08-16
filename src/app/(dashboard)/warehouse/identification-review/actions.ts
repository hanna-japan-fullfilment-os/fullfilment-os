"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markReviewedAction(id: string, staffNotes: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("image_identification_requests")
    .update({ staff_reviewed: true, staff_notes: staffNotes })
    .eq("id", id);

  if (!error) revalidatePath("/warehouse/identification-review");
  return { error: error?.message ?? null };
}
