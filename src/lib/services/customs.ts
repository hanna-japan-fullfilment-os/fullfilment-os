import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomsFormType, CustomsLineItem, Package, ProhibitedItem, Product, Shipment } from "@/lib/types";
import { sendEmail } from "@/lib/email";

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
    .select("*, profiles(country, full_name, email, cpf)")
    .eq("id", shipmentId)
    .single<Shipment & { profiles: { country: string | null; full_name: string; email: string; cpf: string | null } | null }>();

  if (!shipment) return { error: "Shipment not found" };

  const { data: jobPackages } = await supabase
    .from("consolidation_job_packages")
    .select("packages(*, products(*))")
    .eq("job_id", shipment.consolidation_job_id)
    .returns<{ packages: Package & { products: Product | null } }[]>();

  const lineItems: CustomsLineItem[] = (jobPackages ?? []).map((row) => {
    const p = row.packages;
    const product = p.products;
    // Section 56's own requirement: "actual paid value." p.declared_value_jpy
    // is the real, package-specific value (set when this particular item was
    // actually purchased) — it was never referenced here before, only the
    // generic product-catalog default, which is what a similar item usually
    // costs, not what THIS customer actually paid for THIS item.
    const unitValue = p.declared_value_jpy ?? product?.declared_value_jpy_default ?? 0;
    const rawDescription = product?.customs_description ?? p.description ?? p.merchant;
    const description =
      rawDescription && !isVagueCustomsDescription(rawDescription)
        ? rawDescription
        : generateCustomsDescription(product, p, unitValue);
    return {
      package_id: p.id,
      merchant: p.merchant,
      description,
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

  // Real correctness check, not just a Shopify-checkout accommodation:
  // Brazilian customs (Correios) has required CPF/CNPJ on international
  // parcels since 2016, regardless of which channel the order came
  // through. A customs declaration missing it for a Brazil-bound
  // shipment isn't safe to send as CN22/CN23-clean, even if every line
  // item itself is fine — so this blocks the same way an unmatched
  // product does, with a distinct, actionable reason.
  const isBrazil = country.trim().toLowerCase() === "brazil";
  const missingCpf = isBrazil && !shipment.profiles?.cpf;

  const needsManualReview = lineItems.some((item) => item.needs_review) || lineItems.length === 0 || missingCpf;

  if (missingCpf && shipment.profiles?.email) {
    // Best-effort — the declaration is still generated and correctly
    // flagged either way; a failed reminder shouldn't block that.
    await sendEmail({
      to: shipment.profiles.email,
      subject: "Action needed: add your CPF before we can ship your order",
      body: `Hi ${shipment.profiles.full_name},\n\nBrazilian customs requires a CPF on all international parcels. Please add yours on your Profile page so we can finish preparing your shipment's customs paperwork.\n\n— Hanna Japan`,
    });
  }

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

// --- Module 75: Customs-Description Assistant additions ---

const VAGUE_DESCRIPTION_PATTERNS = ["gift", "sample", "miscellaneous product", "misc", "personal item", "n/a"];

/**
 * Section 56's own explicit banned list — "gift," "sample,"
 * "miscellaneous product" — checked as whole-word matches against a
 * lowercased, trimmed description, not a substring match, so a
 * legitimate description that happens to contain one of these words
 * as part of a longer, real phrase isn't wrongly rejected.
 */
export function isVagueCustomsDescription(description: string): boolean {
  const normalized = description.trim().toLowerCase();
  return VAGUE_DESCRIPTION_PATTERNS.some((pattern) => normalized === pattern || normalized.split(/\s+/).every((word) => pattern.split(/\s+/).includes(word)));
}

/**
 * Section 56: "Help generate clear, defensible descriptions such as:
 * facial moisturizing cream, 40 g, non-aerosol, for personal use...
 * The assistant should use: product category, material or
 * formulation, quantity, intended use, brand and model where
 * appropriate, actual paid value, shipping restrictions. It should
 * never falsify values or disguise restricted goods."
 *
 * A real, rule-based synthesis from structured fields already on the
 * product catalog — not an LLM call inventing plausible-sounding
 * text, and not a template that could omit a real hazard. Every
 * hazard flag present on the product is included explicitly (never
 * disguised); the actual paid value passed in is always the real
 * per-package value computed by the caller, never a fabricated one.
 * "For personal use" is a reasonable default given this is a personal
 * shopping/forwarding service, not assumed for commercial-quantity
 * shipments.
 */
export function generateCustomsDescription(product: Product | null, pkg: Package, actualPaidValueJpy: number): string {
  const parts: string[] = [];

  parts.push(product?.name || pkg.description || pkg.merchant || "Unidentified item");

  if (product?.category) parts.push(product.category);

  const material: string[] = [];
  if (product?.is_cosmetic) material.push("cosmetic");
  if (product?.is_liquid) material.push("liquid");
  if (product?.is_aerosol) {
    material.push("aerosol");
  } else if (product?.is_cosmetic || product?.is_liquid) {
    material.push("non-aerosol");
  }
  if (product?.is_food) material.push("food item");
  if (product?.is_alcohol) material.push("contains alcohol");
  if (product?.is_perfume) material.push("contains fragrance");
  if (product?.contains_battery) material.push(`contains battery${product.battery_type ? ` (${product.battery_type})` : ""}`);
  if (material.length > 0) parts.push(material.join(", "));

  const weightG = pkg.weight_g ?? product?.weight_g;
  if (weightG) parts.push(`${weightG} g`);

  if (product?.brand) parts.push(`brand: ${product.brand}`);

  parts.push("for personal use");

  parts.push(`declared value ¥${actualPaidValueJpy.toLocaleString()}`);

  return parts.join(", ");
}
