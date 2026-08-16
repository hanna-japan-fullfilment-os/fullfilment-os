import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getPartnerCustomerOverview } from "@/lib/services/white-label-partners";

export default async function PartnerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: partner } = await supabase.from("partners").select("*").eq("id", id).maybeSingle();
  if (!partner) notFound();

  // getPartnerCustomerOverview reads OTHER customers' profiles/
  // packages/shipments — tables a partner member has no RLS access
  // to at all (they're an ordinary customer-role user, not
  // is_staff()). A raw authenticated-client call here would silently
  // return empty/broken results, not error — the same bug already
  // caught and fixed for the API route. Membership was already
  // verified by the partner fetch above succeeding (RLS: "partners:
  // member reads own partner"); only after that real verification
  // does this elevate to a service-role client for the actual
  // cross-customer read.
  const serviceClient = createServiceRoleClient();
  const overview = await getPartnerCustomerOverview(serviceClient, id);

  return (
    <div>
      <PageHeader
        eyebrow="Partner"
        title={partner.partner_name}
        description="Customer data exchange — real order status for customers who signed up through you, not a live feed."
      />

      {overview.length === 0 ? (
        <EmptyState title="No referred customers yet" body="Customers who sign up through you will show up here." />
      ) : (
        <div className="space-y-2">
          {overview.map((c) => (
            <div key={c.customerId} className="rounded-md border border-sand-border bg-white/60 p-3">
              <p className="text-sm text-ink">{c.fullName}</p>
              <p className="text-xs text-slate-muted">
                {c.activePackages} active package{c.activePackages !== 1 ? "s" : ""} · {c.activeShipments} in transit ·{" "}
                {c.pendingQuotations} pending quotation{c.pendingQuotations !== 1 ? "s" : ""}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
