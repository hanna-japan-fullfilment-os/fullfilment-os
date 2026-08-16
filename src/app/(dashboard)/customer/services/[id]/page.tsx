import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { CheckoutButton } from "./CheckoutButton";
import type { ServiceRequest } from "@/lib/services/service-marketplace";

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: req } = await supabase.from("service_requests").select("*").eq("id", id).single<ServiceRequest>();
  if (!req) notFound();

  const serviceTypeLabel = req.service_type.replace(/_/g, " ");

  return (
    <div>
      <PageHeader eyebrow="Service Marketplace" title={serviceTypeLabel} description={`Status: ${req.status.replace(/_/g, " ")}`} />

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-sand-border bg-white/60 p-6 text-xs text-slate-muted">
        {req.provider_name && <p>Provider: {req.provider_name}</p>}
        {req.price_jpy !== null && <p>Price: ¥{req.price_jpy.toLocaleString()}</p>}
        {req.customer_notes && <p className="col-span-2">Your notes: {req.customer_notes}</p>}
      </div>

      {req.status === "PENDING_PAYMENT" && <CheckoutButton requestId={req.id} serviceTypeLabel={serviceTypeLabel} />}
      {req.status === "RETURNED_TO_WAREHOUSE" && <p className="text-sm text-sage">Back in the warehouse.</p>}
    </div>
  );
}
