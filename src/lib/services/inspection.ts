import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { notifyCustomerForEvent } from "./notification-preferences";

export type InspectionTier = "FREE" | "DETAILED" | "PREMIUM_VIDEO";
export type InspectionOverallResult = "PASSED" | "FAILED" | "NEEDS_REVIEW";

/**
 * Every tier includes the Free checklist's questions — Detailed and
 * Premium Video are strictly additive, not a different set of
 * unrelated questions, matching how the source document frames them
 * ("detailed inspection" builds on the free one, "premium video" adds
 * a video on top of that).
 */
export interface InspectionChecklist {
  packageCountCorrect: boolean;
  exteriorDamage: boolean;
  exteriorDamageNotes?: string;
  productMatchesOrder: boolean;
  colorConfirmed?: boolean;
  sizeConfirmed?: boolean;
  modelConfirmed?: boolean;
  serialNumber?: string;
  labelPhotoUrl?: string;
  expirationDate?: string;
  visibleDefects?: boolean;
  visibleDefectsNotes?: string;
  accessoriesExpectedCount?: number;
  accessoriesActualCount?: number;
  powersOn?: boolean;
}

export interface PackageInspection {
  id: string;
  package_id: string;
  tier: InspectionTier;
  checklist: InspectionChecklist;
  video_url: string | null;
  overall_result: InspectionOverallResult;
  notes: string | null;
  fee_jpy: number;
  performed_by: string | null;
  performed_at: string;
}

/**
 * Customer chooses which service tier they want for a package —
 * Section 4 frames these as tiers a customer picks, not something
 * staff decide unilaterally. Goes through a SECURITY DEFINER function
 * (see migration 0041), not a raw client-side update — the only
 * customer UPDATE policy on `packages` requires status = 'EXPECTED',
 * which is backwards for this feature (inspections matter for
 * packages already at the warehouse), and a broader RLS policy
 * permissive enough to allow this one field would also let a customer
 * modify any other field on their own package via a raw API call. No
 * payment gate here yet — see the README for why that's a deliberate
 * scope boundary, not an oversight.
 */
export async function requestInspectionTier(
  supabase: SupabaseClient,
  packageId: string,
  tier: InspectionTier
): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("request_inspection_tier", {
    p_package_id: packageId,
    p_tier: tier,
  });

  return { data: null, error: error?.message ?? null };
}

export interface RecordInspectionInput {
  tier: InspectionTier;
  checklist: InspectionChecklist;
  videoUrl?: string;
  overallResult: InspectionOverallResult;
  notes?: string;
  feeJpy?: number;
}

/**
 * The actual inspection record — append-only (see migration 0039: no
 * update/delete RLS policy), same "a fact about what staff observed,
 * corrected by recording a new fact, not editing history" reasoning as
 * receiving_events (Module 5). Automatically syncs
 * packages.inspection_result/inspection_notes to the latest result via
 * a database trigger, so existing UI built against those flat fields
 * (Module 21) keeps working without changes.
 */
export async function recordInspection(
  supabase: SupabaseClient,
  userId: string,
  packageId: string,
  input: RecordInspectionInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("package_inspections")
    .insert({
      package_id: packageId,
      tier: input.tier,
      checklist: input.checklist,
      video_url: input.videoUrl || null,
      overall_result: input.overallResult,
      notes: input.notes || null,
      fee_jpy: input.feeJpy ?? 0,
      performed_by: userId,
    })
    .select("id")
    .single();

  if (error) return { data: null, error: error.message };

  const { data: pkg } = await supabase
    .from("packages")
    .select("merchant, customer_id, profiles(full_name, email, phone)")
    .eq("id", packageId)
    .single();

  const profile = pkg?.profiles as unknown as { full_name: string; email: string; phone: string | null } | null;
  if (profile && pkg) {
    const resultText =
      input.overallResult === "PASSED"
        ? "passed inspection"
        : input.overallResult === "FAILED"
          ? "had an issue found during inspection"
          : "needs manual review after inspection";
    await notifyCustomerForEvent(
      supabase,
      pkg.customer_id,
      "INSPECTION_COMPLETED",
      { email: profile.email, phone: profile.phone, fullName: profile.full_name },
      `Inspection complete: your package from ${pkg.merchant ?? "a Japanese store"}`,
      `Hi ${profile.full_name},\n\nWe completed a ${input.tier.toLowerCase().replace("_", " ")} inspection on your package. It ${resultText}.${
        input.notes ? `\n\nNotes: ${input.notes}` : ""
      }\n\nCheck your dashboard for full details.\n\n— Hanna Japan`
    );
  }

  return { data, error: null };
}

export async function getInspectionsForPackage(
  supabase: SupabaseClient,
  packageId: string
): Promise<PackageInspection[]> {
  const { data } = await supabase
    .from("package_inspections")
    .select("*")
    .eq("package_id", packageId)
    .order("performed_at", { ascending: false })
    .returns<PackageInspection[]>();

  return data ?? [];
}

export interface InspectionQueueItem {
  id: string;
  merchant: string | null;
  description: string | null;
  requested_inspection_tier: InspectionTier;
  customer_id: string;
  profiles: { full_name: string; email: string } | null;
}

/**
 * Staff-facing queue: packages with a requested tier. Deliberately
 * simple — doesn't try to detect "already inspected at a lower tier,
 * now requesting higher," it just shows everything with a
 * requested_inspection_tier set; staff use judgment on repeats.
 */
export async function getInspectionQueue(supabase: SupabaseClient): Promise<InspectionQueueItem[]> {
  const { data } = await supabase
    .from("packages")
    .select("id, merchant, description, requested_inspection_tier, customer_id, profiles(full_name, email)")
    .not("requested_inspection_tier", "is", null)
    .order("created_at", { ascending: true })
    .returns<InspectionQueueItem[]>();

  return data ?? [];
}

// --- Module 72: Warehouse Operational Stations additions ---

export interface InspectionContext {
  productCategory: string | null;
  knownRisks: string[];
  protectionTierName: string | null;
  protectionFeatures: string[];
  customerInstructions: string[];
  customerNotes: string | null;
  sellerDescription: string | null;
}

/**
 * Section 53's inspection station: "The employee receives a checklist
 * based on: product category, protection plan, customer instructions,
 * seller description, known product risks." Real composition of five
 * systems built at different points this session (Module 4/17's
 * product catalog hazard flags, Module 58's protection tiers, Module
 * 39's customer handling instructions, and the package's own seller
 * description) into one aggregator — the actual gap was that the
 * inspection page only ever fetched the raw package row, leaving
 * staff to check four other pages by hand for this same context.
 */
export async function getInspectionContext(supabase: SupabaseClient, packageId: string): Promise<InspectionContext> {
  const { data: pkg } = await supabase
    .from("packages")
    .select("description, product_id, products(category, fragile, contains_battery, is_food, is_cosmetic, is_liquid, is_aerosol, is_alcohol, is_perfume)")
    .eq("id", packageId)
    .single<{
      description: string | null;
      product_id: string | null;
      products: {
        category: string | null;
        fragile: boolean;
        contains_battery: boolean;
        is_food: boolean;
        is_cosmetic: boolean;
        is_liquid: boolean;
        is_aerosol: boolean;
        is_alcohol: boolean;
        is_perfume: boolean;
      } | null;
    }>();

  const knownRisks: string[] = [];
  if (pkg?.products) {
    const p = pkg.products;
    if (p.fragile) knownRisks.push("Fragile");
    if (p.contains_battery) knownRisks.push("Contains battery");
    if (p.is_food) knownRisks.push("Food item");
    if (p.is_cosmetic) knownRisks.push("Cosmetic");
    if (p.is_liquid) knownRisks.push("Liquid");
    if (p.is_aerosol) knownRisks.push("Aerosol");
    if (p.is_alcohol) knownRisks.push("Contains alcohol");
    if (p.is_perfume) knownRisks.push("Contains fragrance");
  }

  const [{ data: protection }, { data: instructions }] = await Promise.all([
    supabase
      .from("package_protection_selections")
      .select("protection_tiers(name, included_features)")
      .eq("package_id", packageId)
      .maybeSingle<{ protection_tiers: { name: string; included_features: string[] } | null }>(),
    supabase.from("package_handling_instructions").select("*").eq("package_id", packageId).maybeSingle(),
  ]);

  const customerInstructions: string[] = [];
  if (instructions) {
    if (instructions.hold_for_future_shipment) customerInstructions.push("Hold for future shipment");
    if (instructions.packaging_preference) customerInstructions.push(instructions.packaging_preference.replace(/_/g, " ").toLowerCase());
    if (instructions.add_extra_protection) customerInstructions.push("Add extra protection");
    if (instructions.photograph_before_packing) customerInstructions.push("Photograph before packing");
    if (instructions.do_not_open) customerInstructions.push("Do not open");
    if (instructions.separate_from_other_products) customerInstructions.push("Keep separate from other products");
    if (instructions.wants_return_to_seller) customerInstructions.push("Customer wants this returned to seller");
    if (instructions.dispose_unwanted_inserts) customerInstructions.push("Dispose of unwanted inserts");
    if (instructions.remove_invoices_promotional_material) customerInstructions.push("Remove invoices/promotional material");
    if (instructions.requests_quantity_split) customerInstructions.push("Requests quantity split");
  }

  return {
    productCategory: pkg?.products?.category ?? null,
    knownRisks,
    protectionTierName: protection?.protection_tiers?.name ?? null,
    protectionFeatures: protection?.protection_tiers?.included_features ?? [],
    customerInstructions,
    customerNotes: instructions?.notes ?? null,
    sellerDescription: pkg?.description ?? null,
  };
}
