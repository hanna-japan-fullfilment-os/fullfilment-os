"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createRecord, setEvidenceItem, completeRecord, type UnboxingEvidenceType } from "@/lib/services/unboxing-evidence";

export async function createRecordAction(packageId: string): Promise<{ error: string | null; recordId: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", recordId: null };

  const result = await createRecord(supabase, packageId, user.id);
  if (!result.error) revalidatePath(`/warehouse/inventory/${packageId}/unboxing-evidence`);
  return { error: result.error, recordId: result.data?.id ?? null };
}

export async function setEvidenceItemAction(
  packageId: string,
  recordId: string,
  evidenceType: UnboxingEvidenceType,
  input: { mediaUrl?: string; notes?: string }
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await setEvidenceItem(supabase, recordId, evidenceType, input);
  if (!result.error) revalidatePath(`/warehouse/inventory/${packageId}/unboxing-evidence`);
  return result;
}

export async function completeRecordAction(packageId: string, recordId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await completeRecord(supabase, recordId);
  if (!result.error) revalidatePath(`/warehouse/inventory/${packageId}/unboxing-evidence`);
  return result;
}
