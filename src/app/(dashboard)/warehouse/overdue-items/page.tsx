import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NoticeForm } from "./NoticeForm";
import { findOverdueItems } from "@/lib/services/delay-detection";

const STAGE_LABELS: Record<string, string> = {
  SHOPPING_REQUEST: "Seller shipping",
  PACKAGE: "Inbound to warehouse",
};

export default async function OverdueItemsPage() {
  const supabase = await createClient();
  const candidates = await findOverdueItems(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Overdue items"
        description="Real comparisons against real expected dates — review each one and decide whether to send the customer a delay notice."
      />

      {candidates.length === 0 ? (
        <EmptyState title="Nothing overdue" body="All tracked items are within their expected timeframe." />
      ) : (
        <div className="space-y-3">
          {candidates.map((c) => (
            <div key={`${c.referenceType}-${c.referenceId}`} className="rounded-lg border border-vermilion/30 bg-vermilion/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{c.description}</p>
                <span className="text-xs font-semibold text-vermilion">{c.daysOverdue} days overdue</span>
              </div>
              <p className="text-xs text-slate-muted">
                {STAGE_LABELS[c.referenceType] ?? c.referenceType} · expected {c.expectedDate}
              </p>
              <div className="mt-2">
                <NoticeForm
                  customerId={c.customerId}
                  referenceType={c.referenceType}
                  referenceId={c.referenceId}
                  suggestedStage={STAGE_LABELS[c.referenceType] ?? c.referenceType}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
