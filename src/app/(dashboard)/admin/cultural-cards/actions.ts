"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createCard, type CulturalCardCategory } from "@/lib/services/cultural-cards";

export async function createCardAction(input: {
  category: CulturalCardCategory;
  title: string;
  explanationPt: string;
  explanationEn?: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createCard(supabase, user.id, input);
  if (!result.error) revalidatePath("/admin/cultural-cards");
  return { error: result.error };
}
