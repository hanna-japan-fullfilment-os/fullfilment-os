import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listActiveListings } from "@/lib/services/internal-marketplace";

export default async function MarketplacePage() {
  const supabase = await createClient();
  const listings = await listActiveListings(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Hanna Marketplace"
        title="Buy from other Hanna customers"
        description="Every item here is already in Japan, photographed, identified, weighed, and inspected — much lower uncertainty than an unknown external seller."
      />

      {listings.length === 0 ? (
        <EmptyState title="No listings right now" body="Check back soon." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {listings.map((l) => (
            <Link
              key={l.id}
              href={`/customer/marketplace/${l.id}`}
              className="block overflow-hidden rounded-lg border border-sand-border bg-white/60 hover:border-indigo"
            >
              {l.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.photoUrl} alt={l.productName ?? "Listing"} className="h-40 w-full object-cover" />
              )}
              <div className="p-3">
                <p className="text-sm font-medium text-ink">{l.productName ?? "Item"}</p>
                <p className="text-sm font-semibold text-indigo">R${l.price_brl.toFixed(2)}</p>
                {l.weightG && <p className="text-xs text-slate-muted">{l.weightG}g</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
