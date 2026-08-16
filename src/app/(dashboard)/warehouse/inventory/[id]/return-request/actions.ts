"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateReturnRequest, type UpdateReturnRequestInput } from "@/lib/services/returns-inside-japan";

export async function updateReturnRequestAction(
  packageId: string,
  returnRequestId: string,
  input: UpdateReturnRequestInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await updateReturnRequest(supabase, returnRequestId, input);
  if (!result.error) revalidatePath(`/warehouse/inventory/${packageId}/return-request`);
  return result;
}
