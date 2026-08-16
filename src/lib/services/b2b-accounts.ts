import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type BusinessType =
  | "RETAILER" | "BEAUTY_SALON" | "COLLECTIBLE_STORE" | "FASHION_BOUTIQUE" | "CONTENT_CREATOR"
  | "RESTAURANT" | "SPECIALTY_IMPORTER" | "PROFESSIONAL_BUYER";
export type BusinessMemberRole = "OWNER" | "APPROVER" | "MEMBER";
export type PurchaseOrderStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "FULFILLED";

export interface BusinessAccount {
  id: string;
  company_name: string;
  business_type: BusinessType;
  tax_id: string | null;
  primary_contact_id: string;
  created_at: string;
}

export interface BusinessAccountMember {
  business_account_id: string;
  user_id: string;
  role: BusinessMemberRole;
  approval_limit_brl: number | null;
  added_at: string;
}

/**
 * Creating an account and adding its creator as the first OWNER need
 * to happen atomically — a plain insert can't do that, and it can't
 * solve the chicken-and-egg problem of the membership table's own
 * "owner manages membership" policy requiring an owner that doesn't
 * exist yet. Composes the real create_business_account RPC.
 */
export async function createBusinessAccount(
  supabase: SupabaseClient,
  input: { companyName: string; businessType: BusinessType; taxId?: string }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase.rpc("create_business_account", {
    p_company_name: input.companyName,
    p_business_type: input.businessType,
    p_tax_id: input.taxId || null,
  });

  if (error) return { data: null, error: error.message };
  return { data: { id: data as string }, error: null };
}

export async function listMyBusinessAccounts(supabase: SupabaseClient, userId: string): Promise<BusinessAccount[]> {
  const { data } = await supabase
    .from("business_account_members")
    .select("business_accounts(*)")
    .eq("user_id", userId)
    .returns<{ business_accounts: BusinessAccount }[]>();

  return (data ?? []).map((r) => r.business_accounts).filter(Boolean);
}

export async function listMembers(supabase: SupabaseClient, businessAccountId: string): Promise<(BusinessAccountMember & { fullName: string })[]> {
  const { data } = await supabase
    .from("business_account_members")
    .select("*, profiles(full_name)")
    .eq("business_account_id", businessAccountId)
    .returns<(BusinessAccountMember & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((m) => {
    const { profiles, ...rest } = m;
    return { ...rest, fullName: profiles?.full_name ?? "Unknown" };
  });
}

export async function addMember(
  supabase: SupabaseClient,
  businessAccountId: string,
  userId: string,
  role: BusinessMemberRole,
  approvalLimitBrl?: number
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("business_account_members")
    .insert({ business_account_id: businessAccountId, user_id: userId, role, approval_limit_brl: approvalLimitBrl || null });

  return { data: null, error: error?.message ?? null };
}

export interface PurchaseOrder {
  id: string;
  business_account_id: string;
  po_number: string;
  created_by: string;
  status: PurchaseOrderStatus;
  total_estimated_brl: number;
  cost_center: string | null;
  notes: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface LineItemInput {
  description: string;
  quantity: number;
  estimatedUnitPriceBrl: number;
}

export async function createPurchaseOrderDraft(
  supabase: SupabaseClient,
  businessAccountId: string,
  createdBy: string,
  costCenter: string | undefined,
  lineItems: LineItemInput[]
): Promise<ServiceResult<{ id: string }>> {
  const totalEstimatedBrl = lineItems.reduce((sum, i) => sum + i.quantity * i.estimatedUnitPriceBrl, 0);

  const { data: po, error } = await supabase
    .from("purchase_orders")
    .insert({ business_account_id: businessAccountId, created_by: createdBy, total_estimated_brl: totalEstimatedBrl, cost_center: costCenter || null })
    .select("id")
    .single();

  if (error || !po) return { data: null, error: error?.message ?? "Failed to create purchase order" };

  if (lineItems.length > 0) {
    const { error: itemsError } = await supabase.from("purchase_order_line_items").insert(
      lineItems.map((i) => ({
        purchase_order_id: po.id,
        description: i.description,
        quantity: i.quantity,
        estimated_unit_price_brl: i.estimatedUnitPriceBrl,
      }))
    );
    if (itemsError) return { data: { id: po.id }, error: `Order created, but line items failed: ${itemsError.message}` };
  }

  return { data: { id: po.id }, error: null };
}

/**
 * Real approval-limit business rule, applied server-side
 * (submit_purchase_order RPC) — a MEMBER/APPROVER within their own
 * approval_limit_brl auto-approves; an OWNER always auto-approves;
 * anything else escalates to PENDING_APPROVAL for a human OWNER/
 * APPROVER to decide via approvePurchaseOrder below.
 */
export async function submitPurchaseOrder(supabase: SupabaseClient, poId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("submit_purchase_order", { p_po_id: poId });
  return { data: null, error: error?.message ?? null };
}

export async function approvePurchaseOrder(supabase: SupabaseClient, poId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("approve_purchase_order", { p_po_id: poId });
  return { data: null, error: error?.message ?? null };
}

export async function listPurchaseOrders(supabase: SupabaseClient, businessAccountId: string): Promise<PurchaseOrder[]> {
  const { data } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("business_account_id", businessAccountId)
    .order("created_at", { ascending: false })
    .returns<PurchaseOrder[]>();

  return data ?? [];
}

export async function getPurchaseOrderWithItems(
  supabase: SupabaseClient,
  poId: string
): Promise<{ po: PurchaseOrder | null; items: { description: string; quantity: number; estimated_unit_price_brl: number }[] }> {
  const [{ data: po }, { data: items }] = await Promise.all([
    supabase.from("purchase_orders").select("*").eq("id", poId).single<PurchaseOrder>(),
    supabase.from("purchase_order_line_items").select("description, quantity, estimated_unit_price_brl").eq("purchase_order_id", poId),
  ]);

  return { po: po ?? null, items: items ?? [] };
}
