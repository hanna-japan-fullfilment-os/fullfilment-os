import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { AddItemForm } from "./AddItemForm";

export default async function CreatorCollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: collection } = await supabase.from("collections").select("*").eq("id", id).maybeSingle();
  if (!collection) notFound();

  const { data: items } = await supabase.from("collection_items").select("*").eq("collection_id", id).order("sequence");

  return (
    <div>
      <PageHeader eyebrow="Creator" title={collection.title} description={`Slug: ${collection.slug}`} />

      {collection.creator_commission_rate !== null ? (
        <p className="mb-4 text-xs text-sage">Commission rate: {(collection.creator_commission_rate * 100).toFixed(1)}%, set by Hanna.</p>
      ) : (
        <p className="mb-4 text-xs text-slate-muted">No commission rate set yet — Hanna sets this once your collection is active.</p>
      )}

      <div className="mb-6">
        <AddItemForm collectionId={id} />
      </div>

      <div className="space-y-2">
        {(items ?? []).map((item) => (
          <div key={item.id} className="rounded-md border border-sand-border bg-white/60 p-3">
            <p className="text-sm text-ink">{item.external_name}</p>
            {item.notes && <p className="text-xs text-slate-muted">{item.notes}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
