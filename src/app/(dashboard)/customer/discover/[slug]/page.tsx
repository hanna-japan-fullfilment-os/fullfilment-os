import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getCollectionBySlug } from "@/lib/services/collections";
import { RequestItemButton } from "./RequestItemButton";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { collection, items } = await getCollectionBySlug(supabase, slug);

  if (!collection) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Discover" title={collection.title} description={collection.description ?? undefined} />

      {items.length === 0 ? (
        <p className="text-sm text-slate-muted">Nothing in this collection yet.</p>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {items.map((item) => (
            <div key={item.id} className="rounded-lg border border-sand-border bg-white/60 p-4">
              <p className="text-sm font-medium text-ink">{item.external_name || "Item"}</p>
              {item.notes && <p className="mt-1 text-xs text-slate-muted">{item.notes}</p>}
              {item.release_date && (
                <p className="mt-1 text-xs text-indigo">Release: {item.release_date}</p>
              )}
              {item.external_url && (
                <a
                  href={item.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 block text-xs text-indigo hover:underline"
                >
                  View
                </a>
              )}
              <RequestItemButton
                collectionId={collection.id}
                itemName={item.external_name || "Item from collection"}
                productUrl={item.external_url ?? undefined}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
