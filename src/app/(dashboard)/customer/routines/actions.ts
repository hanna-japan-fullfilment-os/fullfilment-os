"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { startRoutineFromTemplate } from "@/lib/services/routine-shopping";

export async function startRoutineAction(
  templateId: string,
  name: string
): Promise<{ error: string | null; routineId: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", routineId: null };

  const result = await startRoutineFromTemplate(supabase, user.id, templateId, name);
  if (result.data) revalidatePath("/customer/routines");
  return { error: result.error, routineId: result.data?.routineId ?? null };
}
