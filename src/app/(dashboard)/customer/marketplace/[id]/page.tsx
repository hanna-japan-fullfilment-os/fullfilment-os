import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { BuyButton } from "./BuyButton";
import { getListingDetail } from "@/lib/services/internal-marketplace";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const listing = await getListingDetail(supabase, id);
  if (!listing) notFound();

  const isOwnListing = listing.seller_id === user!.id;

  return (
    <div>
      <PageHeader eyebrow="Hanna Marketplace" title={listing.productName ?? "Item"} />

      {listing.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={listing.photoUrl} alt={listing.productName ?? "Listing"} className="mb-4 max-w-md rounded-lg" />
      )}

      <div className="mb-4 rounded-lg border border-sand-border bg-white/60 p-6">
        <p className="text-2xl font-semibold text-indigo">R${listing.price_brl.toFixed(2)}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-muted sm:grid-cols-3">
          {listing.weightG && (
            <div>
              <dt>Weight</dt>
              <dd className="text-ink">{listing.weightG}g</dd>
            </div>
          )}
          {listing.inspectionResult && (
            <div>
              <dt>Inspection</dt>
              <dd className="text-sage">{listing.inspectionResult}</dd>
            </div>
          )}
          <div>
            <dt>Sold by</dt>
            <dd className="text-ink">{listing.sellerName}</dd>
          </div>
        </dl>
        {listing.description && <p className="mt-3 text-sm text-ink">{listing.description}</p>}
      </div>

      {isOwnListing ? (
        <p className="text-xs text-slate-muted">This is your own listing.</p>
      ) : listing.status !== "ACTIVE" ? (
        <p className="text-xs text-vermilion">This listing is no longer available.</p>
      ) : (
        <BuyButton listingId={listing.id} />
      )}
    </div>
  );
}
