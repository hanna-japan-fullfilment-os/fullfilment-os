import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewSubscriptionForm } from "./NewSubscriptionForm";
import { listMySubscriptions, computeDepletionDate, daysUntil } from "@/lib/services/subscription-replenishment";

export default async function SubscriptionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [subscriptions, { data: ownedPackages }] = await Promise.all([
    listMySubscriptions(supabase, user!.id),
    supabase
      .from("packages")
      .select("product_id, received_date, created_at, products(name)")
      .eq("customer_id", user!.id)
      .not("product_id", "is", null)
      .order("created_at", { ascending: false }),
  ]);

  const ownedProducts = (ownedPackages ?? [])
    .filter((p) => p.product_id && p.products)
    .map((p) => ({
      id: p.product_id as string,
      name: (p.products as unknown as { name: string }).name,
      lastPurchaseDate: (p.received_date || p.created_at)!.slice(0, 10),
    }));

  return (
    <div>
      <PageHeader
        eyebrow="Subscription Replenishment"
        title="Never run out"
        description="Hanna estimates when a repeat-use product will run out and reminds you in time to reorder."
      />

      <div className="mb-6">
        <NewSubscriptionForm ownedProducts={ownedProducts} />
      </div>

      {subscriptions.length === 0 ? (
        <EmptyState title="No subscriptions tracked yet" body="Add one above." />
      ) : (
        <div className="space-y-2">
          {subscriptions.map((s) => {
            const depletion = computeDepletionDate(s.last_purchase_date, s.estimated_duration_days);
            const remaining = daysUntil(depletion);
            return (
              <div key={s.id} className="rounded-md border border-sand-border bg-white/60 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-ink">{s.productName}</p>
                  <span className={`text-xs font-semibold ${remaining <= 21 ? "text-vermilion" : "text-slate-muted"}`}>
                    {remaining > 0 ? `${remaining} days left` : "Should have run out"}
                  </span>
                </div>
                {s.auto_replenish_enabled && (
                  <p className="mt-1 text-xs text-indigo">Auto-reorder request enabled</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
