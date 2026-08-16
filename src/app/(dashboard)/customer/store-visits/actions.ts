"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createStoreVisitRequest, authorizeSpending, approvePurchase, startPurchaseCheckout } from "@/lib/services/store-visit-concierge";

export async function createStoreVisitRequestAction(description: string): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await createStoreVisitRequest(supabase, user.id, description);
  if (!result.error) revalidatePath("/customer/store-visits");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function authorizeSpendingAction(requestId: string, spendingLimitJpy: number): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await authorizeSpending(supabase, requestId, spendingLimitJpy);
  if (!result.error) revalidatePath(`/customer/store-visits/${requestId}`);
  return result;
}

export async function approvePurchaseAction(requestId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await approvePurchase(supabase, requestId);
  if (!result.error) revalidatePath(`/customer/store-visits/${requestId}`);
  return result;
}

export async function startCheckoutAction(requestId: string): Promise<{ error: string | null; checkoutUrl: string | null }> {
  const supabase = await createClient();
  const { data: req } = await supabase.from("store_visit_requests").select("*").eq("id", requestId).single();
  if (!req) return { error: "Request not found", checkoutUrl: null };

  const headersList = await headers();
  const origin = headersList.get("origin") ?? `https://${headersList.get("host")}`;

  const result = await startPurchaseCheckout(supabase, req, origin);
  return { error: result.error ?? null, checkoutUrl: result.checkoutUrl };
}
