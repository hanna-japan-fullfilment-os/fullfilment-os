"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createDispositionRequest, type DispositionType } from "@/lib/services/disposition-requests";

export async function createDispositionRequestAction(packageId: string, dispositionType: DispositionType): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createDispositionRequest(supabase, packageId, user.id, dispositionType);
  if (!result.error) revalidatePath(`/customer/packages/${packageId}`);
  return { error: result.error };
}
