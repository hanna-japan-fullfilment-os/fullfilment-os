"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateUserRole as updateUserRoleService } from "@/lib/services/users";
import type { UserRole } from "@/lib/types";

export async function updateUserRole(userId: string, role: UserRole): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await updateUserRoleService(supabase, userId, role);
  if (!error) revalidatePath("/admin");
  return { error };
}
