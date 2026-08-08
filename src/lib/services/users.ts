import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, UserRole } from "@/lib/types";
import type { ServiceResult } from "./packages";

export async function listUsers(supabase: SupabaseClient): Promise<ServiceResult<Profile[]>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<Profile[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

/**
 * RLS ("profiles: admin update any") requires the caller to be an
 * ADMIN. The prevent_role_self_escalation trigger (Module 13) also
 * checks this independently at the trigger level — this update only
 * actually takes effect if BOTH the RLS policy and the trigger agree
 * the caller is an admin, which is exactly the intended defense in
 * depth: an admin changing someone else's role works because they pass
 * both checks, a non-admin's request is rejected by RLS before it even
 * reaches the trigger.
 */
export async function updateUserRole(
  supabase: SupabaseClient,
  userId: string,
  role: UserRole
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  return { data: null, error: error?.message ?? null };
}
