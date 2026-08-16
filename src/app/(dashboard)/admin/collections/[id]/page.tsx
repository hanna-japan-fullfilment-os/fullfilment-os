import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { CollectionForm } from "../CollectionForm";
import { CollectionItemsManager } from "./CollectionItemsManager";
import type { Collection, CollectionItem } from "@/lib/services/collections";

export default async function EditCollectionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: collection }, { data: items }] = await Promise.all([
    supabase.from("collections").select("*").eq("id", id).single<Collection>(),
    supabase
      .from("collection_items")
      .select("*")
      .eq("collection_id", id)
      .order("sequence", { ascending: true })
      .returns<CollectionItem[]>(),
  ]);

  if (!collection) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title={collection.title} description="Edit details and manage items." />
      <div className="mb-8">
        <CollectionForm collection={collection} />
      </div>
      <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Items</h2>
      <CollectionItemsManager collectionId={collection.id} items={items ?? []} />
    </div>
  );
}
