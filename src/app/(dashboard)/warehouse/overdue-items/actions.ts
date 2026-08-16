"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createDelayNotice, type DelayNotice } from "@/lib/services/delay-detection";
import type { LedgerReferenceType } from "@/lib/services/financial-ledger";

export async function createDelayNoticeAction(input: {
  customerId: string;
  referenceType: LedgerReferenceType;
  referenceId: string;
  stage: string;
  reason: string;
  whoCurrentlyControls: string;
  whatHannaHasDone: string;
  whatActionIsAvailable: string;
  newEstimatedDate?: string;
  compensationMayApply?: boolean;
  compensationNote?: string;
}): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createDelayNotice(supabase, user.id, input);
  if (!result.error) revalidatePath("/warehouse/overdue-items");
  return { error: result.error };
}

export type { DelayNotice };
