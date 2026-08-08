"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as productsService from "@/lib/services/products";
import { searchShopifyProducts as shopifySearchProducts, type ShopifyProductSearchResult } from "@/lib/shopify-admin";
import type { Product } from "@/lib/types";

export type { ProductInput } from "@/lib/services/products";
export type { ShopifyProductSearchResult } from "@/lib/shopify-admin";

export async function matchProductByName(query: string): Promise<Product[]> {
  const supabase = await createClient();
  return productsService.matchProductByName(supabase, query);
}

export async function saveProductAlias(productId: string, aliasText: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return productsService.saveProductAlias(supabase, user?.id ?? null, productId, aliasText);
}

export async function getProductById(productId: string): Promise<Product | null> {
  const supabase = await createClient();
  return productsService.getProductById(supabase, productId);
}

export async function createProduct(
  input: productsService.ProductInput
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const result = await productsService.createProduct(supabase, input);
  if (!result.error) revalidatePath("/warehouse/products");
  return result;
}

export async function updateProduct(
  productId: string,
  input: productsService.ProductInput
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await productsService.updateProduct(supabase, productId, input);
  if (!result.error) {
    revalidatePath("/warehouse/products");
    revalidatePath(`/warehouse/products/${productId}`);
  }
  return result;
}

export async function deleteProduct(productId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const result = await productsService.deleteProduct(supabase, productId);
  if (!result.error) revalidatePath("/warehouse/products");
  return result;
}

/**
 * Module 16/18: search the connected Shopify store's catalog to link a
 * variant to this internal product — see src/lib/shopify-admin.ts for
 * the real API client this calls (honest about not being tested
 * against a real store).
 */
export async function searchShopifyProducts(
  query: string
): Promise<{ results: ShopifyProductSearchResult[]; error: string | null }> {
  return shopifySearchProducts(query);
}

export async function linkShopifyProduct(
  productId: string,
  shopifyProductId: string,
  shopifyVariantId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ shopify_product_id: shopifyProductId, shopify_variant_id: shopifyVariantId })
    .eq("id", productId);

  if (!error) {
    revalidatePath("/warehouse/products");
    revalidatePath(`/warehouse/products/${productId}`);
  }
  return { error: error?.message ?? null };
}

export async function unlinkShopifyProduct(productId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ shopify_product_id: null, shopify_variant_id: null })
    .eq("id", productId);

  if (!error) {
    revalidatePath("/warehouse/products");
    revalidatePath(`/warehouse/products/${productId}`);
  }
  return { error: error?.message ?? null };
}
