"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createListing } from "@/lib/services/internal-marketplace";

export async function createListingAction(
  packageId: string,
  priceBrl: number,
  dispositionRequestId?: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await createListing(supabase, user.id, { packageId, priceBrl, dispositionRequestId });
  if (!result.error) revalidatePath(`/customer/packages/${packageId}`);
  return { error: result.error };
}
