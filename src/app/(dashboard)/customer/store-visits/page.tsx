import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewRequestForm } from "./NewRequestForm";
import { listMyStoreVisitRequests } from "@/lib/services/store-visit-concierge";

const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted",
  AVAILABILITY_CONFIRMED: "Availability confirmed",
  SPENDING_AUTHORIZED: "Spending authorized",
  VISIT_IN_PROGRESS: "Shopper visiting",
  AWAITING_CUSTOMER_APPROVAL: "Awaiting your approval",
  APPROVED_FOR_PURCHASE: "Approved — ready to pay",
  PURCHASED: "Purchased",
  DECLINED_BY_CUSTOMER: "Declined",
  UNAVAILABLE: "Unavailable",
};

export default async function StoreVisitsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const requests = await listMyStoreVisitRequests(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Store-in-Japan Concierge"
        title="For items you can't find online"
        description="Hanna's shopper visits the actual store, shows you the exact item, and you approve it before we buy."
      />

      <div className="mb-6">
        <NewRequestForm />
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No requests yet" body="Submit one above." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Link key={r.id} href={`/customer/store-visits/${r.id}`} className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{r.product_or_store_description}</p>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{STATUS_LABEL[r.status]}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
