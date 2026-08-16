import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FlagRow } from "./FlagRow";
import { DetectionButton } from "./DetectionButton";
import { listOpenFlags } from "@/lib/services/fraud-detection";

export default async function FraudReviewPage() {
  const supabase = await createClient();
  const flags = await listOpenFlags(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Fraud & abuse review"
        description="Risk scoring and manual review, not blind blocking — internal only, never visible to the flagged customer."
      />

      <DetectionButton />

      {flags.length === 0 ? (
        <EmptyState title="No open flags" body="Nothing needs review right now." />
      ) : (
        <div className="space-y-2">
          {flags.map((f) => (
            <FlagRow key={f.id} flag={f} />
          ))}
        </div>
      )}
    </div>
  );
}
