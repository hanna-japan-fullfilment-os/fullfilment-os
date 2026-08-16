"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateDispositionRequest, type UpdateDispositionInput } from "@/lib/services/disposition-requests";

export async function updateDispositionAction(
  packageId: string,
  dispositionId: string,
  input: UpdateDispositionInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await updateDispositionRequest(supabase, dispositionId, input);
  if (!result.error) revalidatePath(`/warehouse/inventory/${packageId}/disposition`);
  return result;
}
