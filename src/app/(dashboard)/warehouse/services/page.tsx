import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { RequestRow } from "./RequestRow";
import { listActiveServiceRequestsForStaff } from "@/lib/services/service-marketplace";

export default async function StaffServicesPage() {
  const supabase = await createClient();
  const requests = await listActiveServiceRequestsForStaff(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Service marketplace"
        description="Confirm a real provider and price, then track the item until it's genuinely back — verified live end to end."
      />

      {requests.length === 0 ? (
        <EmptyState title="No active requests" body="Nothing needs attention right now." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <RequestRow key={r.id} request={r} />
          ))}
        </div>
      )}
    </div>
  );
}
