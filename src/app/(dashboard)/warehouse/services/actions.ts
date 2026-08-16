"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { confirmRequest, markCompleted, returnToWarehouse } from "@/lib/services/service-marketplace";

export async function confirmRequestAction(requestId: string, providerName: string, priceJpy: number): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await confirmRequest(supabase, requestId, providerName, priceJpy);
  if (!result.error) revalidatePath("/warehouse/services");
  return result;
}

export async function markCompletedAction(requestId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await markCompleted(supabase, requestId);
  if (!result.error) revalidatePath("/warehouse/services");
  return result;
}

export async function returnToWarehouseAction(requestId: string, returnPackageStatus: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await returnToWarehouse(supabase, requestId, returnPackageStatus);
  if (!result.error) revalidatePath("/warehouse/services");
  return result;
}
