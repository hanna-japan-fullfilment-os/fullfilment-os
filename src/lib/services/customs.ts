import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomsFormType, CustomsLineItem, Package, ProhibitedItem, Product, Shipment } from "@/lib/types";

interface ShipmentWithCustomer extends Shipment {
  profiles: { full_name: string; email: string; country: string | null } | null;
}

export async function getShipmentsForStaff(supabase: SupabaseClient): Promise<ShipmentWithCustomer[]> {
  const { data } = await supabase
    .from("shipments")
    .select("*, profiles(full_name, email, country)")
    .order("created_at", { ascending: false })
    .returns<ShipmentWithCustomer[]>();

  return data ?? [];
}

/**
 * buildCustomsDeclaration: pulls HS code, customs description, declared
 * value, and country of origin from each package's matched product
 * (Module 8), falling back to whatever the package itself has on file
 * for anything not matched to a catalog product — and flags those
 * unmatched lines for manual review rather than silently guessing.
 * Determines CN22 vs CN23 from the configurable per-country threshold
 * (Module 12 spec: this must not be hardcoded). Upserts one declaration
 * per shipment, so re-running after fixing product data regenerates it.
 */
export async function buildCustomsDeclaration(
  supabase: SupabaseClient,
  userId: string,
  shipmentId: string
): Promise<{ error: string | null }> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("*, profiles(country)")
    .eq("id", shipmentId)
    .single<Shipment & { profiles: { country: string | null } | null }>();

  if (!shipment) return { error: "Shipment not found" };

  const { data: jobPackages } = await supabase
    .from("consolidation_job_packages")
    .select("packages(*, products(*))")
    .eq("job_id", shipment.consolidation_job_id)
    .returns<{ packages: Package & { products: Product | null } }[]>();

  const lineItems: CustomsLineItem[] = (jobPackages ?? []).map((row) => {
    const p = row.packages;
    const product = p.products;
    const unitValue = product?.declared_value_jpy_default ?? 0;
    return {
      package_id: p.id,
      merchant: p.merchant,
      description: product?.customs_description ?? p.description ?? p.merchant,
      hs_code: product?.hs_code ?? null,
      quantity: 1,
      unit_value_jpy: unitValue,
      value_jpy: unitValue,
      weight_g: p.weight_g ?? product?.weight_g ?? 0,
      country_of_origin: product?.country_of_origin ?? null,
      needs_review: !product || !product.hs_code,
      prohibited: false,
      prohibited_reason: null,
    };
  });

  const totalValueJpy = lineItems.reduce((sum, item) => sum + item.value_jpy, 0);
  const country = shipment.profiles?.country ?? "";

  const { data: prohibitedRules } = await supabase
    .from("prohibited_items")
    .select("*")
    .ilike("destination_country", country)
    .returns<ProhibitedItem[]>();

  for (const item of lineItems) {
    const haystack = `${item.description ?? ""} ${item.merchant ?? ""}`.toLowerCase();
    for (const rule of prohibitedRules ?? []) {
      const needle = rule.item_pattern.replace(/%/g, "").toLowerCase().trim();
      if (needle && haystack.includes(needle)) {
        item.prohibited = true;
        item.prohibited_reason = rule.reason;
        break;
      }
    }
  }

  const hasProhibitedItems = lineItems.some((item) => item.prohibited);
  const needsManualReview = lineItems.some((item) => item.needs_review) || lineItems.length === 0;

  const { data: threshold } = await supabase
    .from("customs_form_thresholds")
    .select("cn23_threshold_jpy")
    .ilike("destination_country", country)
    .maybeSingle();

  let cn23ThresholdJpy = threshold?.cn23_threshold_jpy;
  if (cn23ThresholdJpy === undefined) {
    const { data: fallback } = await supabase
      .from("customs_form_thresholds")
      .select("cn23_threshold_jpy")
      .eq("destination_country", "DEFAULT")
      .single();
    cn23ThresholdJpy = fallback?.cn23_threshold_jpy ?? 20000;
  }

  const formType: CustomsFormType = totalValueJpy > cn23ThresholdJpy ? "CN23" : "CN22";

  const { error } = await supabase.from("customs_declarations").upsert(
    {
      shipment_id: shipmentId,
      form_type: formType,
      total_value_jpy: totalValueJpy,
      line_items: lineItems,
      needs_manual_review: needsManualReview,
      has_prohibited_items: hasProhibitedItems,
      generated_by: userId,
      generated_at: new Date().toISOString(),
    },
    { onConflict: "shipment_id" }
  );

  return { error: error?.message ?? null };
}
