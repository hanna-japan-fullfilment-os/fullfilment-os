import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { listPublishedCollections } from "@/lib/services/collections";
import { getTrendingProducts } from "@/lib/services/trending";

export default async function DiscoverPage() {
  const supabase = await createClient();
  const [{ data: collections }, trending] = await Promise.all([
    listPublishedCollections(supabase),
    getTrendingProducts(supabase),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Discover"
        title="Discover"
        description="Curated picks from the Hanna team, and what other customers are actually requesting."
      />

      <div className="mb-8 rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Trending
        </h2>
        {trending.length === 0 ? (
          <p className="text-sm text-slate-muted">
            Not enough recent activity yet to show trends — check back once more packages come through.
          </p>
        ) : (
          <div className="space-y-2">
            {trending.map((t) => (
              <div key={t.productId} className="flex justify-between text-sm">
                <span className="text-ink">{t.name}</span>
                <span className="text-xs text-slate-muted">{t.requestCount} recent requests</span>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-muted">
          Based on real packages received by Hanna customers recently — not an external trend feed.
        </p>
      </div>

      <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Collections
      </h2>
      {!collections || collections.length === 0 ? (
        <p className="text-sm text-slate-muted">No collections published yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {collections.map((c) => (
            <Link
              key={c.id}
              href={`/customer/discover/${c.slug}`}
              className="block rounded-lg border border-sand-border bg-white/60 p-4 hover:border-indigo"
            >
              <p className="text-sm font-medium text-ink">{c.title}</p>
              {c.description && <p className="mt-1 text-xs text-slate-muted">{c.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
