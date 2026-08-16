"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateUserRole as updateUserRoleService } from "@/lib/services/users";
import { setMembershipTier } from "@/lib/services/loyalty";
import type { UserRole, MembershipTier } from "@/lib/types";

export async function updateUserRole(userId: string, role: UserRole): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await updateUserRoleService(supabase, userId, role);
  if (!error) revalidatePath("/admin");
  return { error };
}

export async function updateUserMembershipTier(
  userId: string,
  tier: MembershipTier
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await setMembershipTier(supabase, userId, tier);
  if (!error) revalidatePath("/admin");
  return { error };
}
