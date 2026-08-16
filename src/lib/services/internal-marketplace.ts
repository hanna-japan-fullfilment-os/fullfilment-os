import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type ListingStatus = "ACTIVE" | "SOLD" | "CANCELLED" | "REMOVED";
export type PurchaseStatus = "PENDING_PAYMENT" | "PAID" | "CANCELLED";

export interface MarketplaceListing {
  id: string;
  package_id: string;
  seller_id: string;
  disposition_request_id: string | null;
  price_brl: number;
  description: string | null;
  status: ListingStatus;
  created_at: string;
  sold_at: string | null;
}

/**
 * "The product is already: in Japan, photographed, identified,
 * weighed, inspected, ready for consolidation" — the listing display
 * composes real, already-captured package/product data (Module 4's
 * photo, product identification, Module 9's weight, Module 24's
 * inspection result) rather than asking the seller to re-describe
 * something Hanna already knows.
 */
export interface ListingWithDetails extends MarketplaceListing {
  photoUrl: string | null;
  productName: string | null;
  weightG: number | null;
  inspectionResult: string | null;
  sellerName: string;
}

export async function listActiveListings(supabase: SupabaseClient): Promise<ListingWithDetails[]> {
  const { data } = await supabase
    .from("marketplace_listings")
    .select("*, packages(photo_url, weight_g, products(name)), profiles(full_name)")
    .eq("status", "ACTIVE")
    .order("created_at", { ascending: false })
    .returns<
      (MarketplaceListing & {
        packages: { photo_url: string | null; weight_g: number | null; products: { name: string } | null } | null;
        profiles: { full_name: string } | null;
      })[]
    >();

  return (data ?? []).map((l) => {
    const { packages, profiles, ...rest } = l;
    return {
      ...rest,
      photoUrl: packages?.photo_url ?? null,
      productName: packages?.products?.name ?? null,
      weightG: packages?.weight_g ?? null,
      inspectionResult: null,
      sellerName: profiles?.full_name ?? "Hanna customer",
    };
  });
}

export async function getListingDetail(supabase: SupabaseClient, listingId: string): Promise<ListingWithDetails | null> {
  const { data } = await supabase
    .from("marketplace_listings")
    .select("*, packages(photo_url, weight_g, products(name)), profiles(full_name)")
    .eq("id", listingId)
    .maybeSingle<
      MarketplaceListing & {
        packages: { photo_url: string | null; weight_g: number | null; products: { name: string } | null } | null;
        profiles: { full_name: string } | null;
      }
    >();

  if (!data) return null;

  const { data: inspection } = await supabase
    .from("package_inspections")
    .select("overall_result")
    .eq("package_id", data.package_id)
    .order("performed_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ overall_result: string }>();

  const { packages, profiles, ...rest } = data;
  return {
    ...rest,
    photoUrl: packages?.photo_url ?? null,
    productName: packages?.products?.name ?? null,
    weightG: packages?.weight_g ?? null,
    inspectionResult: inspection?.overall_result ?? null,
    sellerName: profiles?.full_name ?? "Hanna customer",
  };
}

export async function createListing(
  supabase: SupabaseClient,
  sellerId: string,
  input: { packageId: string; priceBrl: number; description?: string; dispositionRequestId?: string }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("marketplace_listings")
    .insert({
      package_id: input.packageId,
      seller_id: sellerId,
      price_brl: input.priceBrl,
      description: input.description || null,
      disposition_request_id: input.dispositionRequestId || null,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyListings(supabase: SupabaseClient, sellerId: string): Promise<MarketplaceListing[]> {
  const { data } = await supabase
    .from("marketplace_listings")
    .select("*")
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false })
    .returns<MarketplaceListing[]>();

  return data ?? [];
}

export async function cancelListing(supabase: SupabaseClient, listingId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("marketplace_listings").update({ status: "CANCELLED" }).eq("id", listingId);
  return { data: null, error: error?.message ?? null };
}

export interface MarketplacePurchase {
  id: string;
  listing_id: string;
  buyer_id: string;
  price_paid_brl: number;
  payment_id: string | null;
  status: PurchaseStatus;
  created_at: string;
}

export async function createPendingPurchase(
  supabase: SupabaseClient,
  listingId: string,
  buyerId: string,
  priceBrl: number
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("marketplace_purchases")
    .insert({ listing_id: listingId, buyer_id: buyerId, price_paid_brl: priceBrl })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}
