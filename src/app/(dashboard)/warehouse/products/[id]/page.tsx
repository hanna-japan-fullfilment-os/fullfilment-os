import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ProductForm } from "../ProductForm";
import { ShopifyLinkWidget } from "../ShopifyLinkWidget";
import type { Product } from "@/lib/types";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase.from("products").select("*").eq("id", id).single<Product>();

  if (!product) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title={product.name} description="Edit this product's catalog entry." />
      <div className="mb-5">
        <ShopifyLinkWidget
          productId={product.id}
          linkedShopifyProductId={product.shopify_product_id}
          linkedShopifyVariantId={product.shopify_variant_id}
        />
      </div>
      <ProductForm product={product} />
    </div>
  );
}
