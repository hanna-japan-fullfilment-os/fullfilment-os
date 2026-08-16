import type { SupabaseClient } from "@supabase/supabase-js";
import type { Package, Product } from "@/lib/types";
import { getInspectionsForPackage, type PackageInspection } from "./inspection";

export interface ChainOfCustodyEvent {
  id: string;
  action: string;
  notes: string | null;
  created_at: string;
}

export interface PackageDigitalTwin {
  package: Package;
  product: Product | null;
  volumetricWeightG: number | null;
  billableWeightG: number | null;
  hazardFlags: string[];
  customsDescriptionDraft: string | null;
  inspections: PackageInspection[];
  chainOfCustody: ChainOfCustodyEvent[];
}

const HAZARD_FIELD_LABELS: [keyof Product, string][] = [
  ["fragile", "Fragile"],
  ["contains_battery", "Contains battery"],
  ["is_food", "Food"],
  ["is_cosmetic", "Cosmetic"],
  ["is_liquid", "Liquid"],
  ["is_aerosol", "Aerosol"],
  ["is_alcohol", "Alcohol"],
  ["is_perfume", "Perfume"],
  ["is_plant_product", "Plant product"],
  ["is_animal_product", "Animal product"],
  ["contains_magnet", "Contains magnet"],
  ["is_dangerous_goods", "Dangerous goods"],
  ["is_medication", "Medication"],
  ["is_supplement", "Supplement"],
  ["is_flammable", "Flammable"],
  ["requires_special_documentation", "Requires special documentation"],
  ["is_temperature_sensitive", "Temperature-sensitive"],
  ["is_perishable", "Expiring soon"],
  ["is_high_counterfeit_risk_category", "High counterfeit-risk category"],
];

/**
 * Section 18's "package digital twin" — deliberately a composition,
 * not new data. Nearly everything this section asks for already
 * exists scattered across packages (weight, dimensions, photos,
 * shelf_location, packaging-handling booleans), products (fragility
 * and every hazard flag from Modules 17/27/33), package_inspections
 * (Module 24), and receiving_events (Module 5, chain of custody —
 * customer read access added this module, see migration 0055). This
 * function's job is aggregation into one coherent view, which is what
 * makes "the customer could inspect the package before authorizing
 * shipment" actually possible — before this, that data existed but
 * was never assembled anywhere a customer could see it.
 *
 * The 3D box visualization the source document mentions is explicitly
 * hedged there as "eventually" — a genuine stretch goal even by the
 * document's own framing, not built this pass.
 */
export async function getPackageDigitalTwin(
  supabase: SupabaseClient,
  packageId: string
): Promise<PackageDigitalTwin | null> {
  const { data: pkg } = await supabase
    .from("packages")
    .select("*, products(*)")
    .eq("id", packageId)
    .single<Package & { products: Product | null }>();

  if (!pkg) return null;

  const { products: product, ...packageFields } = pkg;

  const [inspections, { data: events }] = await Promise.all([
    getInspectionsForPackage(supabase, packageId),
    supabase
      .from("receiving_events")
      .select("id, action, notes, created_at")
      .eq("package_id", packageId)
      .order("created_at", { ascending: true })
      .returns<ChainOfCustodyEvent[]>(),
  ]);

  let volumetricWeightG: number | null = null;
  if (packageFields.length_cm && packageFields.width_cm && packageFields.height_cm) {
    volumetricWeightG = Math.round(
      ((packageFields.length_cm * packageFields.width_cm * packageFields.height_cm) / 5000) * 1000
    );
  }

  const billableWeightG =
    packageFields.weight_g !== null && volumetricWeightG !== null
      ? Math.max(packageFields.weight_g, volumetricWeightG)
      : (packageFields.weight_g ?? volumetricWeightG);

  const hazardFlags = product
    ? HAZARD_FIELD_LABELS.filter(([field]) => Boolean(product[field])).map(([, label]) => label)
    : [];

  const customsDescriptionDraft = product?.customs_description ?? packageFields.description ?? packageFields.merchant ?? null;

  return {
    package: packageFields,
    product,
    volumetricWeightG,
    billableWeightG,
    hazardFlags,
    customsDescriptionDraft,
    inspections,
    chainOfCustody: events ?? [],
  };
}
