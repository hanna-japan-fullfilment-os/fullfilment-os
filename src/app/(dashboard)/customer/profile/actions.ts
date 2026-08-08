"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateMyProfile } from "@/lib/services/profile";

export type { ProfileUpdateInput } from "@/lib/services/profile";

export async function updateProfile(
  input: Parameters<typeof updateMyProfile>[2]
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not signed in" };

  const { error } = await updateMyProfile(supabase, user.id, input);

  if (!error) {
    revalidatePath("/customer/profile");
    revalidatePath("/customer");
  }

  return { error };
}
