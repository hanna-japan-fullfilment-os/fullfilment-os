"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as b2b from "@/lib/services/b2b-accounts";

export async function createBusinessAccountAction(input: {
  companyName: string;
  businessType: b2b.BusinessType;
  taxId?: string;
}): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await b2b.createBusinessAccount(supabase, input);
  if (!result.error) revalidatePath("/customer/business");
  return { error: result.error, id: result.data?.id ?? null };
}

export async function createPurchaseOrderAction(
  businessAccountId: string,
  costCenter: string | undefined,
  lineItems: b2b.LineItemInput[]
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", id: null };

  const result = await b2b.createPurchaseOrderDraft(supabase, businessAccountId, user.id, costCenter, lineItems);
  if (result.data) {
    await b2b.submitPurchaseOrder(supabase, result.data.id);
    revalidatePath(`/customer/business/${businessAccountId}`);
  }
  return { error: result.error, id: result.data?.id ?? null };
}

export async function approvePurchaseOrderAction(businessAccountId: string, poId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await b2b.approvePurchaseOrder(supabase, poId);
  if (!result.error) revalidatePath(`/customer/business/${businessAccountId}`);
  return result;
}

export async function addMemberAction(
  businessAccountId: string,
  email: string,
  role: b2b.BusinessMemberRole,
  approvalLimitBrl?: number
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!profile) return { error: "No Hanna account found with that email" };

  const result = await b2b.addMember(supabase, businessAccountId, profile.id, role, approvalLimitBrl);
  if (!result.error) revalidatePath(`/customer/business/${businessAccountId}`);
  return result;
}
