import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getMyLoyaltySummary } from "@/lib/services/loyalty";

const TYPE_COLOR: Record<string, string> = {
  EARNED: "text-sage",
  REDEEMED: "text-vermilion",
  ADJUSTED: "text-indigo",
  EXPIRED: "text-slate-muted",
};

export default async function LoyaltyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const summary = await getMyLoyaltySummary(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Loyalty"
        title={`${summary.tier} tier`}
        description="Points aren't just for spending — real actions that make things easier for Hanna, like registering a package before it arrives or approving a quotation quickly, earn real points automatically."
      />

      <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
        <p className="text-xs uppercase tracking-wide text-slate-muted">Points balance</p>
        <p className="font-[family-name:var(--font-display)] text-3xl font-semibold text-ink">{summary.pointsBalance}</p>
      </div>

      <h2 className="mb-2 text-sm font-semibold text-ink">History</h2>
      {summary.transactions.length === 0 ? (
        <EmptyState title="No activity yet" body="Points earned from useful actions will show up here." />
      ) : (
        <div className="space-y-2">
          {summary.transactions.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
              <div>
                <p className="text-sm text-ink">{t.notes ?? t.transaction_type}</p>
                <p className="text-xs text-slate-muted">{new Date(t.created_at).toLocaleDateString()}</p>
              </div>
              <span className={`text-sm font-semibold ${TYPE_COLOR[t.transaction_type]}`}>
                {t.points > 0 ? "+" : ""}
                {t.points}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
