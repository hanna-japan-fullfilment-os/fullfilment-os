import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DispositionForm } from "./DispositionForm";
import { getDispositionRequestForPackage } from "@/lib/services/disposition-requests";

export default async function StaffDispositionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const dispositionRequest = await getDispositionRequestForPackage(supabase, id);

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title="Resale / disposition" description="Section 43's alternatives to international shipment." />

      {!dispositionRequest ? (
        <EmptyState title="No disposition chosen" body="The customer hasn't requested a disposition for this package." />
      ) : (
        <DispositionForm packageId={id} dispositionRequest={dispositionRequest} />
      )}
    </div>
  );
}
