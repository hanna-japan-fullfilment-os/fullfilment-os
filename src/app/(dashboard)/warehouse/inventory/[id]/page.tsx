import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PackageEditForm } from "./PackageEditForm";
import { ProductMatchWidget } from "../../ProductMatchWidget";
import { getPackageHandlingInstructions } from "@/lib/services/package-handling-instructions";
import type { Package, Product } from "@/lib/types";

interface PackageWithCustomer extends Package {
  profiles: { full_name: string; email: string; warehouse_accounts: { warehouse_code: string }[] | null } | null;
}

export default async function PackageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: pkg } = await supabase
    .from("packages")
    .select("*, profiles(full_name, email, warehouse_accounts(warehouse_code))")
    .eq("id", id)
    .single<PackageWithCustomer>();

  if (!pkg) {
    notFound();
  }

  const linkedProduct = pkg.product_id
    ? (await supabase.from("products").select("*").eq("id", pkg.product_id).single<Product>()).data
    : null;

  const handlingInstructions = await getPackageHandlingInstructions(supabase, pkg.id);

  const warehouseCode = pkg.profiles?.warehouse_accounts?.[0]?.warehouse_code;

  const activeInstructionLabels: string[] = [];
  if (handlingInstructions) {
    if (handlingInstructions.hold_for_future_shipment) activeInstructionLabels.push("Hold for future shipment");
    if (handlingInstructions.packaging_preference === "REMOVE_RETAIL_PACKAGING") activeInstructionLabels.push("Remove retail packaging");
    if (handlingInstructions.packaging_preference === "PRESERVE_RETAIL_PACKAGING") activeInstructionLabels.push("Preserve retail packaging");
    if (handlingInstructions.add_extra_protection) activeInstructionLabels.push("Add extra protection");
    if (handlingInstructions.photograph_before_packing) activeInstructionLabels.push("Photograph before packing");
    if (handlingInstructions.do_not_open) activeInstructionLabels.push("Do not open");
    if (handlingInstructions.separate_from_other_products) activeInstructionLabels.push("Separate from other products");
    if (handlingInstructions.wants_return_to_seller) activeInstructionLabels.push("Wants return to seller");
    if (handlingInstructions.dispose_unwanted_inserts) activeInstructionLabels.push("Dispose unwanted inserts");
    if (handlingInstructions.remove_invoices_promotional_material) activeInstructionLabels.push("Remove invoices/promo material");
    if (handlingInstructions.requests_quantity_split) activeInstructionLabels.push("Requests quantity split");
  }

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Inventory"
        title={pkg.merchant || "Package"}
        description={
          pkg.profiles
            ? `${pkg.profiles.full_name} · ${pkg.profiles.email}${warehouseCode ? ` · ${warehouseCode}` : ""}`
            : undefined
        }
      />
      {activeInstructionLabels.length > 0 && (
        <div className="mb-5 rounded-md border border-vermilion/30 bg-vermilion/5 px-4 py-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-vermilion">
            Customer handling instructions
          </p>
          <p className="text-sm text-ink">{activeInstructionLabels.join(" · ")}</p>
          {handlingInstructions?.notes && (
            <p className="mt-1 text-xs text-slate-muted">&quot;{handlingInstructions.notes}&quot;</p>
          )}
        </div>
      )}
      {pkg.requested_inspection_tier && (
        <div className="mb-5 flex items-center justify-between rounded-md border border-indigo/30 bg-indigo/5 px-4 py-3">
          <p className="text-sm text-ink">
            Customer requested: <span className="font-semibold">{pkg.requested_inspection_tier.replace("_", " ")}</span> inspection
          </p>
          <Link
            href={`/warehouse/inventory/${pkg.id}/inspect`}
            className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep"
          >
            Record inspection
          </Link>
        </div>
      )}
      <div className="max-w-xl mb-5 rounded-lg border border-sand-border bg-white/60 p-6">
        <ProductMatchWidget packageId={pkg.id} linkedProduct={linkedProduct ?? null} />
      </div>
      <PackageEditForm pkg={pkg} />
      <div className="mt-4 space-x-4">
        <Link href={`/warehouse/inventory/${pkg.id}/inspect`} className="text-xs font-medium text-indigo hover:underline">
          Record an inspection for this package →
        </Link>
        <Link href={`/warehouse/inventory/${pkg.id}/unboxing-evidence`} className="text-xs font-medium text-indigo hover:underline">
          Record unboxing evidence →
        </Link>
        <Link href={`/warehouse/inventory/${pkg.id}/return-request`} className="text-xs font-medium text-indigo hover:underline">
          Manage return request →
        </Link>
        <Link href={`/warehouse/inventory/${pkg.id}/disposition`} className="text-xs font-medium text-indigo hover:underline">
          Manage disposition →
        </Link>
      </div>
    </div>
  );
}
