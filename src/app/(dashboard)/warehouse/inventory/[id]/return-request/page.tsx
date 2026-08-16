import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ReturnRequestForm } from "./ReturnRequestForm";
import { getReturnRequestForPackage } from "@/lib/services/returns-inside-japan";

export default async function StaffReturnRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const returnRequest = await getReturnRequestForPackage(supabase, id);

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title="Return inside Japan" description="Section 42's financial breakdown for returning this item to the seller." />

      {!returnRequest ? (
        <EmptyState title="No return request" body="The customer hasn't started evaluating a return for this package." />
      ) : (
        <ReturnRequestForm packageId={id} returnRequest={returnRequest} />
      )}
    </div>
  );
}
