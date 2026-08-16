import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listMyCredits } from "@/lib/services/performance-guarantee-credits";

const LABELS: Record<string, string> = {
  DETAILED_INSPECTION: "Detailed inspection",
  CONSOLIDATION: "Consolidation",
  CLAIM_RESPONSE: "Claim response",
};

export default async function CreditsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const credits = await listMyCredits(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Performance Guarantee"
        title="Credits for our own missed commitments"
        description="When we miss a processing commitment that's genuinely under our control, we credit your Hanna Wallet automatically — no need to ask."
      />

      {credits.length === 0 ? (
        <EmptyState title="No credits yet" body="This means we've been keeping our own commitments." />
      ) : (
        <div className="space-y-2">
          {credits.map((c) => (
            <div key={c.id} className="rounded-md border border-sand-border bg-white/60 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{LABELS[c.operation_type] ?? c.operation_type}</p>
                <span className="text-sm font-semibold text-sage">+R${c.credit_amount_brl.toFixed(2)}</span>
              </div>
              <p className="text-xs text-slate-muted">
                Took {c.business_days_elapsed} business days — we commit to {c.expected_business_days}. Credited{" "}
                {new Date(c.created_at).toLocaleDateString()}.
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
