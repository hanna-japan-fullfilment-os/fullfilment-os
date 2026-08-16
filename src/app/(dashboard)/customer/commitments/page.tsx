import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { listCommitments } from "@/lib/services/service-level-commitments";

const LABELS: Record<string, string> = {
  PACKAGE_REGISTRATION: "Package registration",
  STANDARD_PHOTOS: "Standard photos",
  DETAILED_INSPECTION: "Detailed inspection",
  CONSOLIDATION: "Consolidation",
  CLAIM_RESPONSE: "Claim response",
};

export default async function CommitmentsPage() {
  const supabase = await createClient();
  const commitments = await listCommitments(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Our Commitments"
        title="Expected processing times"
        description="Real commitments, tracked against real timestamps — you'll see an in-progress badge on your packages and claims showing whether we're on track."
      />

      <div className="space-y-2">
        {commitments.map((c) => (
          <div key={c.operation_type} className="rounded-md border border-sand-border bg-white/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">{LABELS[c.operation_type] ?? c.operation_type}</p>
              <span className="text-xs font-semibold text-indigo">
                within {c.expected_business_days} business day{c.expected_business_days !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-muted">{c.description}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 text-xs text-slate-muted">
        Package registration and standard photos happen at the same moment your package is logged in — there&apos;s
        no separate step to measure a live status against, so those two commitments are shown here as a
        statement of intent rather than a tracked badge.
      </p>
    </div>
  );
}
