"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as sharedConsolidationService from "@/lib/services/shared-consolidation";

export type { CostAllocationMethod } from "@/lib/services/shared-consolidation";

export async function createGroupAction(
  name: string,
  costAllocationMethod: sharedConsolidationService.CostAllocationMethod
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await sharedConsolidationService.createGroup(supabase, user.id, name, costAllocationMethod);
  if (!result.error) revalidatePath("/customer/groups");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function inviteMemberAction(groupId: string, customerEmail: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: invitee } = await supabase.from("profiles").select("id").eq("email", customerEmail).single();
  if (!invitee) return { error: "No Hanna customer found with that email" };

  const result = await sharedConsolidationService.inviteMember(supabase, groupId, invitee.id, user.id);
  if (!result.error) revalidatePath(`/customer/groups/${groupId}`);
  return result;
}

export async function respondToInviteAction(memberRowId: string, accept: boolean): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await sharedConsolidationService.respondToInvite(supabase, memberRowId, accept);
  if (!result.error) revalidatePath("/customer/groups");
  return result;
}

export async function contributePackageAction(groupId: string, packageId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await sharedConsolidationService.contributePackage(supabase, groupId, user.id, packageId);
  if (!result.error) revalidatePath(`/customer/groups/${groupId}`);
  return result;
}

export async function calculateCostSharesAction(groupId: string, totalShippingCostJpy: number) {
  const supabase = await createClient();
  return sharedConsolidationService.calculateCostShares(supabase, groupId, totalShippingCostJpy);
}
