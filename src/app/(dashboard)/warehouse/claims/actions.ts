"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as claimsService from "@/lib/services/claims";

export type { UpdateClaimInput } from "@/lib/services/claims";

export async function updateClaim(
  claimId: string,
  input: claimsService.UpdateClaimInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await claimsService.updateClaim(supabase, claimId, input);
  if (!result.error) {
    revalidatePath("/warehouse/claims");
    revalidatePath(`/warehouse/claims/${claimId}`);
    revalidatePath("/customer/claims");
  }
  return result;
}

export async function addClaimEvent(
  claimId: string,
  action: string,
  notes?: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await claimsService.addClaimEvent(supabase, claimId, user.id, action, notes);
  if (!result.error) {
    revalidatePath(`/warehouse/claims/${claimId}`);
  }
  return result;
}

export async function logCommunicationAction(
  claimId: string,
  input: { direction: "SENT" | "RECEIVED"; party: "SELLER" | "CARRIER"; content: string }
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await claimsService.logCommunication(supabase, claimId, user.id, input);
  if (!result.error) {
    revalidatePath(`/warehouse/claims/${claimId}`);
    revalidatePath("/customer/claims");
  }
  return result;
}
