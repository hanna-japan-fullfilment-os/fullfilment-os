import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listActiveStoreVisitRequestsForStaff } from "@/lib/services/store-visit-concierge";

export default async function StaffStoreVisitsPage() {
  const supabase = await createClient();
  const requests = await listActiveStoreVisitRequestsForStaff(supabase);

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title="Store-in-Japan requests" description="Active requests needing staff action." />

      {requests.length === 0 ? (
        <EmptyState title="No active requests" body="Nothing needs attention right now." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Link key={r.id} href={`/warehouse/store-visits/${r.id}`} className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">
                  {r.customerName} — {r.product_or_store_description}
                </p>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{r.status}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
