import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EvidenceChecklist } from "./EvidenceChecklist";
import { getRecordForPackage, getRecordWithItems } from "@/lib/services/unboxing-evidence";
import { StartRecordButton } from "./StartRecordButton";

export default async function UnboxingEvidencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const record = await getRecordForPackage(supabase, id);
  const { items } = record ? await getRecordWithItems(supabase, record.id) : { items: [] };

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Unboxing evidence"
        description="For expensive or sensitive items — protects both Hanna and the customer during disputes."
      />

      {!record ? (
        <StartRecordButton packageId={id} />
      ) : (
        <EvidenceChecklist packageId={id} recordId={record.id} existingItems={items} status={record.status} />
      )}
    </div>
  );
}
