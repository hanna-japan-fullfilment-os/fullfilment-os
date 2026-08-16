import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ExceptionRow } from "./ExceptionRow";
import { DetectionButton } from "./DetectionButton";
import { listOpenExceptions } from "@/lib/services/warehouse-exceptions";

export default async function WarehouseExceptionsPage() {
  const supabase = await createClient();
  const exceptions = await listOpenExceptions(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Exceptions"
        description="Every exception has an owner, a deadline, and a real resolution path — internal only, not customer-visible."
      />

      <DetectionButton />

      {exceptions.length === 0 ? (
        <EmptyState title="No open exceptions" body="Nothing needs attention right now." />
      ) : (
        <div className="space-y-2">
          {exceptions.map((e) => (
            <ExceptionRow key={e.id} exception={e} />
          ))}
        </div>
      )}
    </div>
  );
}
