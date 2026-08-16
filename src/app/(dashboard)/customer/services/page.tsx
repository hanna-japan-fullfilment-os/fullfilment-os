import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewRequestForm } from "./NewRequestForm";
import { listMyServiceRequests } from "@/lib/services/service-marketplace";

const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Requested",
  CONFIRMED: "Confirmed",
  PENDING_PAYMENT: "Ready to pay",
  OUT_FOR_SERVICE: "Out for service",
  COMPLETED: "Completed — awaiting return",
  RETURNED_TO_WAREHOUSE: "Back at the warehouse",
  CANCELLED: "Cancelled",
};

export default async function ServicesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [requests, { data: availablePackages }] = await Promise.all([
    listMyServiceRequests(supabase, user!.id),
    supabase.from("packages").select("id, merchant").eq("customer_id", user!.id).eq("status", "STORED"),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Service Marketplace"
        title="Specialized services for items in your warehouse"
        description="Hanna coordinates the provider and tracks your item until it's genuinely back in the warehouse."
      />

      <div className="mb-6">
        <NewRequestForm availablePackages={availablePackages ?? []} />
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No service requests yet" body="Request one above." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Link key={r.id} href={`/customer/services/${r.id}`} className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{r.service_type.replace(/_/g, " ")}</p>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{STATUS_LABEL[r.status]}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
