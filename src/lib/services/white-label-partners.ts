import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type PartnerType = "JAPANESE_RETAILER" | "BRAZILIAN_STORE" | "INFLUENCER" | "TRAVEL_COMPANY" | "BEAUTY_PROFESSIONAL" | "MARKETPLACE_COMMUNITY";
export type PartnerStatus = "PENDING" | "ACTIVE" | "SUSPENDED";
export type PartnerMemberRole = "ADMIN" | "STAFF";

export interface Partner {
  id: string;
  partner_name: string;
  partner_type: PartnerType;
  contact_email: string;
  logo_url: string | null;
  brand_color: string | null;
  custom_subdomain: string | null;
  revenue_share_rate: number | null;
  status: PartnerStatus;
  created_at: string;
}

/** ADMIN-only via RLS ("partners: staff full access" requires is_staff(), but revenue_share_rate itself is further admin-gated by a trigger — see the migration). */
export async function createPartner(
  supabase: SupabaseClient,
  input: { partnerName: string; partnerType: PartnerType; contactEmail: string; logoUrl?: string; brandColor?: string; customSubdomain?: string }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("partners")
    .insert({
      partner_name: input.partnerName,
      partner_type: input.partnerType,
      contact_email: input.contactEmail,
      logo_url: input.logoUrl || null,
      brand_color: input.brandColor || null,
      custom_subdomain: input.customSubdomain || null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listAllPartners(supabase: SupabaseClient): Promise<Partner[]> {
  const { data } = await supabase.from("partners").select("*").order("created_at", { ascending: false }).returns<Partner[]>();
  return data ?? [];
}

export async function getMyPartners(supabase: SupabaseClient, userId: string): Promise<Partner[]> {
  const { data } = await supabase
    .from("partner_members")
    .select("partners(*)")
    .eq("user_id", userId)
    .returns<{ partners: Partner }[]>();

  return (data ?? []).map((r) => r.partners).filter(Boolean);
}

export async function addPartnerMember(
  supabase: SupabaseClient,
  partnerId: string,
  userId: string,
  role: PartnerMemberRole
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("partner_members").insert({ partner_id: partnerId, user_id: userId, role });
  return { data: null, error: error?.message ?? null };
}

/** Admin-only real write to a real financial field — see the migration's trigger for why this is the only path that actually works. */
export async function setRevenueShareRate(supabase: SupabaseClient, partnerId: string, rate: number): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("partners").update({ revenue_share_rate: rate }).eq("id", partnerId);
  return { data: null, error: error?.message ?? null };
}

/** Succeeds exactly once per customer — see the migration's claim_partner_referral for why. */
export async function claimPartnerReferral(supabase: SupabaseClient, partnerId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("claim_partner_referral", { p_partner_id: partnerId });
  return { data: null, error: error?.message ?? null };
}

export interface ReferredCustomerOverview {
  customerId: string;
  fullName: string;
  email: string;
  activePackages: number;
  activeShipments: number;
  pendingQuotations: number;
}

/**
 * Section 47's "customer data exchange," built honestly as what it
 * actually is: a scoped, read-only overview composing real existing
 * data (packages/shipments/quotations), filtered to customers this
 * partner actually referred — not a new operational dataset, and not
 * a real-time webhook exchange (that's explicitly not built this
 * pass, see the README).
 */
export async function getPartnerCustomerOverview(supabase: SupabaseClient, partnerId: string): Promise<ReferredCustomerOverview[]> {
  const { data: customers } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("referring_partner_id", partnerId);

  if (!customers || customers.length === 0) return [];

  const overview: ReferredCustomerOverview[] = [];

  for (const c of customers) {
    const [{ count: activePackages }, { count: activeShipments }, { data: myRequests }] = await Promise.all([
      supabase.from("packages").select("id", { count: "exact", head: true }).eq("customer_id", c.id).neq("status", "SHIPPED"),
      supabase.from("shipments").select("id", { count: "exact", head: true }).eq("customer_id", c.id).neq("status", "DELIVERED"),
      // Deliberately not filtering on a joined table's column via dot
      // notation (e.g. .is("quotations.approved_at", null)) — the
      // same unverified-embedded-filter risk identified and rewritten
      // in Module 56. Counted client-side instead, on data already
      // scoped to this one customer.
      supabase.from("personal_shopping_requests").select("quotations(approved_at)").eq("customer_id", c.id).returns<{ quotations: { approved_at: string | null }[] }[]>(),
    ]);

    const pendingQuotations = (myRequests ?? []).filter((r) => r.quotations.some((q) => !q.approved_at)).length;

    overview.push({
      customerId: c.id,
      fullName: c.full_name,
      email: c.email,
      activePackages: activePackages ?? 0,
      activeShipments: activeShipments ?? 0,
      pendingQuotations,
    });
  }

  return overview;
}
