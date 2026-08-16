import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type CostAllocationMethod = "ACTUAL_WEIGHT" | "VOLUMETRIC" | "PRODUCT_VALUE" | "EQUAL_SHARE" | "CUSTOM";
export type GroupMemberStatus = "INVITED" | "ACCEPTED" | "DECLINED";

export interface ConsolidationGroup {
  id: string;
  name: string;
  admin_customer_id: string;
  cost_allocation_method: CostAllocationMethod;
  status: "OPEN" | "FINALIZED";
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  customer_id: string;
  invited_by: string;
  status: GroupMemberStatus;
  joined_at: string | null;
}

export interface MemberCostShare {
  customerId: string;
  contributionCount: number;
  totalWeightG: number;
  totalVolumetricG: number;
  totalDeclaredValueJpy: number;
  shareFraction: number;
  allocatedCostJpy: number;
}

export async function createGroup(
  supabase: SupabaseClient,
  adminCustomerId: string,
  name: string,
  costAllocationMethod: CostAllocationMethod
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("consolidation_groups")
    .insert({ name, admin_customer_id: adminCustomerId, cost_allocation_method: costAllocationMethod })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function inviteMember(
  supabase: SupabaseClient,
  groupId: string,
  customerId: string,
  invitedBy: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("consolidation_group_members")
    .insert({ group_id: groupId, customer_id: customerId, invited_by: invitedBy });

  return { data: null, error: error?.message ?? null };
}

export async function respondToInvite(
  supabase: SupabaseClient,
  memberRowId: string,
  accept: boolean
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("consolidation_group_members")
    .update({ status: accept ? "ACCEPTED" : "DECLINED", joined_at: accept ? new Date().toISOString() : null })
    .eq("id", memberRowId);

  return { data: null, error: error?.message ?? null };
}

export async function contributePackage(
  supabase: SupabaseClient,
  groupId: string,
  customerId: string,
  packageId: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("consolidation_group_contributions")
    .insert({ group_id: groupId, customer_id: customerId, package_id: packageId });

  return { data: null, error: error?.message ?? null };
}

export interface GroupDetail {
  group: ConsolidationGroup | null;
  members: GroupMember[];
  contributions: { customerId: string; packageId: string; weightG: number; volumetricG: number; declaredValueJpy: number }[];
}

export async function getGroupDetail(supabase: SupabaseClient, groupId: string): Promise<GroupDetail> {
  const [{ data: group }, { data: members }, { data: contributions }] = await Promise.all([
    supabase.from("consolidation_groups").select("*").eq("id", groupId).single<ConsolidationGroup>(),
    supabase.from("consolidation_group_members").select("*").eq("group_id", groupId).returns<GroupMember[]>(),
    supabase
      .from("consolidation_group_contributions")
      .select("customer_id, package_id, packages(weight_g, length_cm, width_cm, height_cm, declared_value_jpy)")
      .eq("group_id", groupId)
      .returns<
        {
          customer_id: string;
          package_id: string;
          packages: { weight_g: number | null; length_cm: number | null; width_cm: number | null; height_cm: number | null; declared_value_jpy: number | null } | null;
        }[]
      >(),
  ]);

  const mappedContributions = (contributions ?? []).map((c) => {
    const p = c.packages;
    const weightG = p?.weight_g ?? 0;
    const volumetricG =
      p?.length_cm && p?.width_cm && p?.height_cm
        ? Math.round(((p.length_cm * p.width_cm * p.height_cm) / 5000) * 1000)
        : 0;
    return {
      customerId: c.customer_id,
      packageId: c.package_id,
      weightG,
      volumetricG,
      declaredValueJpy: p?.declared_value_jpy ?? 0,
    };
  });

  return { group: group ?? null, members: members ?? [], contributions: mappedContributions };
}

/**
 * Section 25's cost-split calculation, computed from real package data
 * — weight_g, dimensional volume, and declared_value_jpy all already
 * exist on packages (Modules 4/17), nothing here is estimated or
 * fabricated. Deliberately does not auto-execute the resulting
 * transfers between members' wallets — staff use this breakdown to
 * settle manually through Module 43's already-tested wallet tools,
 * composing a proven mechanism rather than writing new automated
 * multi-party settlement logic.
 */
export async function calculateCostShares(
  supabase: SupabaseClient,
  groupId: string,
  totalShippingCostJpy: number
): Promise<MemberCostShare[]> {
  const { contributions } = await getGroupDetail(supabase, groupId);

  const byCustomer = new Map<string, { count: number; weightG: number; volumetricG: number; declaredValueJpy: number }>();
  for (const c of contributions) {
    const existing = byCustomer.get(c.customerId) ?? { count: 0, weightG: 0, volumetricG: 0, declaredValueJpy: 0 };
    existing.count += 1;
    existing.weightG += c.weightG;
    existing.volumetricG += c.volumetricG;
    existing.declaredValueJpy += c.declaredValueJpy;
    byCustomer.set(c.customerId, existing);
  }

  const { data: group } = await supabase
    .from("consolidation_groups")
    .select("cost_allocation_method")
    .eq("id", groupId)
    .single();
  const method = (group?.cost_allocation_method as CostAllocationMethod) ?? "EQUAL_SHARE";

  const customers = Array.from(byCustomer.keys());
  const totals = {
    weightG: customers.reduce((s, c) => s + byCustomer.get(c)!.weightG, 0),
    volumetricG: customers.reduce((s, c) => s + byCustomer.get(c)!.volumetricG, 0),
    declaredValueJpy: customers.reduce((s, c) => s + byCustomer.get(c)!.declaredValueJpy, 0),
  };

  return customers.map((customerId) => {
    const c = byCustomer.get(customerId)!;
    let shareFraction: number;

    switch (method) {
      case "ACTUAL_WEIGHT":
        shareFraction = totals.weightG > 0 ? c.weightG / totals.weightG : 1 / customers.length;
        break;
      case "VOLUMETRIC":
        shareFraction = totals.volumetricG > 0 ? c.volumetricG / totals.volumetricG : 1 / customers.length;
        break;
      case "PRODUCT_VALUE":
        shareFraction = totals.declaredValueJpy > 0 ? c.declaredValueJpy / totals.declaredValueJpy : 1 / customers.length;
        break;
      case "EQUAL_SHARE":
      case "CUSTOM":
      default:
        shareFraction = 1 / customers.length;
        break;
    }

    return {
      customerId,
      contributionCount: c.count,
      totalWeightG: c.weightG,
      totalVolumetricG: c.volumetricG,
      totalDeclaredValueJpy: c.declaredValueJpy,
      shareFraction,
      allocatedCostJpy: Math.round(totalShippingCostJpy * shareFraction),
    };
  });
}
