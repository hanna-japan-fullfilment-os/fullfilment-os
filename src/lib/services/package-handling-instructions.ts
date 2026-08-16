import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type PackagingPreference = "REMOVE_RETAIL_PACKAGING" | "PRESERVE_RETAIL_PACKAGING" | "ECO_FRIENDLY_PACKAGING";

export interface PackageHandlingInstructions {
  id: string;
  package_id: string;
  customer_id: string;
  hold_for_future_shipment: boolean;
  packaging_preference: PackagingPreference | null;
  add_extra_protection: boolean;
  photograph_before_packing: boolean;
  do_not_open: boolean;
  separate_from_other_products: boolean;
  wants_return_to_seller: boolean;
  dispose_unwanted_inserts: boolean;
  remove_invoices_promotional_material: boolean;
  requests_quantity_split: boolean;
  notes: string | null;
  updated_at: string;
}

export interface PackageHandlingInstructionsInput {
  holdForFutureShipment?: boolean;
  packagingPreference?: PackagingPreference | null;
  addExtraProtection?: boolean;
  photographBeforePacking?: boolean;
  doNotOpen?: boolean;
  separateFromOtherProducts?: boolean;
  wantsReturnToSeller?: boolean;
  disposeUnwantedInserts?: boolean;
  removeInvoicesPromotionalMaterial?: boolean;
  requestsQuantitySplit?: boolean;
  notes?: string;
}

export async function getPackageHandlingInstructions(
  supabase: SupabaseClient,
  packageId: string
): Promise<PackageHandlingInstructions | null> {
  const { data } = await supabase
    .from("package_handling_instructions")
    .select("*")
    .eq("package_id", packageId)
    .single<PackageHandlingInstructions>();

  return data ?? null;
}

/**
 * Section 20's per-item instructions — upserts on package_id so
 * setting instructions twice updates the same row rather than
 * creating duplicates. RLS ("customer full access to own") is the
 * real enforcement; this is just a clean interface to it. Input is
 * camelCase, mapped to the table's snake_case columns here — matching
 * the convention every other service in this codebase follows (e.g.
 * products.ts's ProductInput), so callers never need to know the
 * database's own column naming.
 */
export async function setPackageHandlingInstructions(
  supabase: SupabaseClient,
  packageId: string,
  customerId: string,
  input: PackageHandlingInstructionsInput
): Promise<ServiceResult<null>> {
  const update: Record<string, unknown> = { package_id: packageId, customer_id: customerId };
  if (input.holdForFutureShipment !== undefined) update.hold_for_future_shipment = input.holdForFutureShipment;
  if (input.packagingPreference !== undefined) update.packaging_preference = input.packagingPreference;
  if (input.addExtraProtection !== undefined) update.add_extra_protection = input.addExtraProtection;
  if (input.photographBeforePacking !== undefined) update.photograph_before_packing = input.photographBeforePacking;
  if (input.doNotOpen !== undefined) update.do_not_open = input.doNotOpen;
  if (input.separateFromOtherProducts !== undefined) update.separate_from_other_products = input.separateFromOtherProducts;
  if (input.wantsReturnToSeller !== undefined) update.wants_return_to_seller = input.wantsReturnToSeller;
  if (input.disposeUnwantedInserts !== undefined) update.dispose_unwanted_inserts = input.disposeUnwantedInserts;
  if (input.removeInvoicesPromotionalMaterial !== undefined)
    update.remove_invoices_promotional_material = input.removeInvoicesPromotionalMaterial;
  if (input.requestsQuantitySplit !== undefined) update.requests_quantity_split = input.requestsQuantitySplit;
  if (input.notes !== undefined) update.notes = input.notes || null;

  const { error } = await supabase.from("package_handling_instructions").upsert(update, { onConflict: "package_id" });

  return { data: null, error: error?.message ?? null };
}
