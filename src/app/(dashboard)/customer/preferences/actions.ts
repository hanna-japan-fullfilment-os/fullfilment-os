"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { upsertMemory, type CustomerServiceMemoryInput } from "@/lib/services/customer-service-memory";

export async function saveMemoryAction(input: CustomerServiceMemoryInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await upsertMemory(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/preferences");
  return result;
}
