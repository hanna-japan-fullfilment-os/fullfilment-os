"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as instructionsService from "@/lib/services/package-handling-instructions";

export type { PackageHandlingInstructionsInput } from "@/lib/services/package-handling-instructions";

export async function setHandlingInstructions(
  packageId: string,
  input: instructionsService.PackageHandlingInstructionsInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const result = await instructionsService.setPackageHandlingInstructions(supabase, packageId, user.id, input);
  if (!result.error) revalidatePath(`/customer/packages/${packageId}`);
  return result;
}
