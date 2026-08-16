"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRequest, startServiceCheckout } from "@/lib/services/service-marketplace";
import type { MarketplaceServiceType } from "@/lib/services/service-marketplace";

export async function createServiceRequestAction(input: {
  packageId: string;
  serviceType: MarketplaceServiceType;
  customerNotes?: string;
}): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await createServiceRequest(supabase, user.id, input);
  if (!result.error) revalidatePath("/customer/services");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function startCheckoutAction(requestId: string, serviceTypeLabel: string): Promise<{ error: string | null; checkoutUrl: string | null }> {
  const supabase = await createClient();
  const { data: req } = await supabase.from("service_requests").select("*").eq("id", requestId).single();
  if (!req) return { error: "Request not found", checkoutUrl: null };

  const headersList = await headers();
  const origin = headersList.get("origin") ?? `https://${headersList.get("host")}`;

  const result = await startServiceCheckout(req, serviceTypeLabel, origin);
  return { error: result.error ?? null, checkoutUrl: result.checkoutUrl };
}
