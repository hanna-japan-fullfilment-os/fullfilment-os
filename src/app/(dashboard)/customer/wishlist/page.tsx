import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { WishlistForm } from "./WishlistForm";
import { RemoveButton } from "./RemoveButton";
import { listWishlist } from "@/lib/services/wishlist";

export default async function WishlistPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: items } = await listWishlist(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Discover"
        title="Wishlist"
        description="Save things you're keeping an eye on — you can convert any item into a shopping request whenever you're ready."
      />

      <div className="mb-6">
        <WishlistForm />
      </div>

      {!items || items.length === 0 ? (
        <EmptyState title="Nothing saved yet" body="Add something you're watching above." />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-lg border border-sand-border bg-white/60 p-4">
              <div>
                <p className="text-sm text-ink">{item.external_name || "Untitled item"}</p>
                {item.external_url && (
                  <a href={item.external_url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo hover:underline">
                    View link
                  </a>
                )}
                <p className="mt-1 text-xs text-slate-muted">
                  {item.target_price_jpy && `Target: ¥${item.target_price_jpy.toLocaleString()}`}
                  {item.notify_on_restock && " · Restock alert on"}
                  {item.notify_on_price_drop && " · Price-drop alert on"}
                </p>
              </div>
              <RemoveButton itemId={item.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
