import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export interface Collection {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  collection_type: "CURATED" | "TRENDING_MANUAL" | "NEW_RELEASE" | "LIMITED_EDITION";
  is_published: boolean;
  created_by: string | null;
  creator_id: string | null;
  creator_commission_rate: number | null;
  created_at: string;
}

export interface CollectionItem {
  id: string;
  collection_id: string;
  product_id: string | null;
  external_url: string | null;
  external_name: string | null;
  external_image_url: string | null;
  notes: string | null;
  release_date: string | null;
  sequence: number;
  created_at: string;
}

export async function listPublishedCollections(supabase: SupabaseClient): Promise<ServiceResult<Collection[]>> {
  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .returns<Collection[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function getCollectionBySlug(
  supabase: SupabaseClient,
  slug: string
): Promise<{ collection: Collection | null; items: CollectionItem[] }> {
  const { data: collection } = await supabase
    .from("collections")
    .select("*")
    .eq("slug", slug)
    .single<Collection>();

  if (!collection) return { collection: null, items: [] };

  const { data: items } = await supabase
    .from("collection_items")
    .select("*")
    .eq("collection_id", collection.id)
    .order("sequence", { ascending: true })
    .returns<CollectionItem[]>();

  return { collection, items: items ?? [] };
}

// --- Staff/admin side ---

export async function listAllCollections(supabase: SupabaseClient): Promise<ServiceResult<Collection[]>> {
  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<Collection[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export interface CollectionInput {
  title: string;
  slug: string;
  description?: string;
  collectionType: Collection["collection_type"];
  isPublished: boolean;
}

// RLS ("collections: admin write") rejects this at the database if the
// caller isn't an ADMIN.
export async function createCollection(
  supabase: SupabaseClient,
  userId: string,
  input: CollectionInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("collections")
    .insert({
      title: input.title,
      slug: input.slug,
      description: input.description || null,
      collection_type: input.collectionType,
      is_published: input.isPublished,
      created_by: userId,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function updateCollection(
  supabase: SupabaseClient,
  collectionId: string,
  input: Partial<CollectionInput>
): Promise<ServiceResult<null>> {
  const update: Record<string, unknown> = {};
  if (input.title !== undefined) update.title = input.title;
  if (input.slug !== undefined) update.slug = input.slug;
  if (input.description !== undefined) update.description = input.description;
  if (input.collectionType !== undefined) update.collection_type = input.collectionType;
  if (input.isPublished !== undefined) update.is_published = input.isPublished;

  const { error } = await supabase.from("collections").update(update).eq("id", collectionId);
  return { data: null, error: error?.message ?? null };
}

export interface CollectionItemInput {
  productId?: string;
  externalUrl?: string;
  externalName?: string;
  externalImageUrl?: string;
  notes?: string;
  releaseDate?: string;
  sequence?: number;
}

export async function addCollectionItem(
  supabase: SupabaseClient,
  collectionId: string,
  input: CollectionItemInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("collection_items")
    .insert({
      collection_id: collectionId,
      product_id: input.productId || null,
      external_url: input.externalUrl || null,
      external_name: input.externalName || null,
      external_image_url: input.externalImageUrl || null,
      notes: input.notes || null,
      release_date: input.releaseDate || null,
      sequence: input.sequence ?? 0,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function removeCollectionItem(supabase: SupabaseClient, itemId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("collection_items").delete().eq("id", itemId);
  return { data: null, error: error?.message ?? null };
}

// --- Module 65: Creator and Influencer Accounts additions ---

/**
 * Section 46's creator collections — reuses this exact table (a
 * nullable creator_id distinguishes a customer's own collection from
 * a staff-curated one; NULL keeps all existing collections working
 * unchanged). Unlike createCollection above, RLS ("collections:
 * creator manages own") allows this for any authenticated user
 * setting creator_id to themselves — not gated to admins.
 * creator_commission_rate is never accepted here even if a caller
 * tried to pass one: a database trigger forces it to null on any
 * non-admin insert regardless, a real, verified backstop, not just
 * this function choosing not to expose the field.
 */
export async function createCreatorCollection(
  supabase: SupabaseClient,
  creatorId: string,
  input: { title: string; slug: string; description?: string; isPublished: boolean }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("collections")
    .insert({
      title: input.title,
      slug: input.slug,
      description: input.description || null,
      collection_type: "CURATED",
      is_published: input.isPublished,
      creator_id: creatorId,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyCreatorCollections(supabase: SupabaseClient, creatorId: string): Promise<Collection[]> {
  const { data } = await supabase
    .from("collections")
    .select("*")
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false })
    .returns<Collection[]>();

  return data ?? [];
}

export async function setCreatorCommissionRate(supabase: SupabaseClient, collectionId: string, rate: number): Promise<ServiceResult<null>> {
  // Only succeeds for an admin session — the same trigger that blocks
  // a creator's own attempt also permits an admin's real write.
  const { error } = await supabase.from("collections").update({ creator_commission_rate: rate }).eq("id", collectionId);
  return { data: null, error: error?.message ?? null };
}
