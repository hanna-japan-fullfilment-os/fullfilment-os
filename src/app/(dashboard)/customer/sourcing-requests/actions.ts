"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as sourcingAgentService from "@/lib/services/sourcing-agent";

export type { SourcingRequestInput, SourcingRequestStatus } from "@/lib/services/sourcing-agent";

export async function createSourcingRequestAction(
  input: sourcingAgentService.SourcingRequestInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await sourcingAgentService.createSourcingRequest(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/sourcing-requests");
  return { error: result.error };
}

export async function updateStatusAction(
  requestId: string,
  status: sourcingAgentService.SourcingRequestStatus
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await sourcingAgentService.updateSourcingRequestStatus(supabase, requestId, status);
  if (!result.error) revalidatePath("/customer/sourcing-requests");
  return result;
}
