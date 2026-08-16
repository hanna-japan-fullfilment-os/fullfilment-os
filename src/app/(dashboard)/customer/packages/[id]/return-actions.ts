"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createReturnRequest } from "@/lib/services/returns-inside-japan";

export async function createReturnRequestAction(packageId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createReturnRequest(supabase, packageId, user.id);
  if (!result.error) revalidatePath(`/customer/packages/${packageId}`);
  return { error: result.error };
}
