import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PackageEditForm } from "./PackageEditForm";
import { ProductMatchWidget } from "../../ProductMatchWidget";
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

  const warehouseCode = pkg.profiles?.warehouse_accounts?.[0]?.warehouse_code;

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
      <div className="max-w-xl mb-5 rounded-lg border border-sand-border bg-white/60 p-6">
        <ProductMatchWidget packageId={pkg.id} linkedProduct={linkedProduct ?? null} />
      </div>
      <PackageEditForm pkg={pkg} />
    </div>
  );
}
