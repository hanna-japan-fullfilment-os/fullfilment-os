import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { StaffControls } from "./StaffControls";
import type { StoreVisitRequest } from "@/lib/services/store-visit-concierge";

export default async function StaffStoreVisitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase.from("store_visit_requests").select("*, profiles(full_name)").eq("id", id).single();
  if (!request) notFound();

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title={request.product_or_store_description} description={`Customer: ${(request.profiles as unknown as { full_name: string } | null)?.full_name ?? "Unknown"} · Status: ${request.status}`} />
      <StaffControls request={request as StoreVisitRequest} />
    </div>
  );
}
