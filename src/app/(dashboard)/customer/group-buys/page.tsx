import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { JoinCampaignButton } from "./JoinCampaignButton";
import { listOpenCampaigns } from "@/lib/services/group-buy";

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  MINIMUM_MET: "Minimum reached — proceeding",
};

export default async function GroupBuysPage() {
  const supabase = await createClient();
  const campaigns = await listOpenCampaigns(supabase);

  const withCounts = await Promise.all(
    campaigns.map(async (c) => {
      const { count } = await supabase
        .from("group_buy_participants")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", c.id)
        .eq("payment_status", "PAID");
      return { ...c, paidCount: count ?? 0 };
    })
  );

  return (
    <div>
      <PageHeader
        eyebrow="Community Group Buys"
        title="Hanna-organized group purchases"
        description="Join a campaign for limited or high-demand products. If the minimum isn't reached by the deadline, you're refunded to your Hanna Wallet."
      />

      {withCounts.length === 0 ? (
        <EmptyState title="No open campaigns" body="Check back soon." />
      ) : (
        <div className="space-y-4">
          {withCounts.map((c) => (
            <div key={c.id} className="rounded-lg border border-sand-border bg-white/60 p-6">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
                  {c.title}
                </h2>
                <span className="text-xs font-medium text-indigo">{STATUS_LABELS[c.status]}</span>
              </div>
              {c.description && <p className="mb-2 text-sm text-slate-muted">{c.description}</p>}
              <div className="mb-3 grid grid-cols-2 gap-2 text-xs text-slate-muted sm:grid-cols-4">
                <p>Price: R${c.estimated_price_brl.toFixed(2)}</p>
                <p>
                  Participants: {c.paidCount}/{c.min_participants} minimum
                </p>
                <p>Deadline: {c.deadline}</p>
                {c.shipping_estimate_days_min && (
                  <p>
                    Shipping: {c.shipping_estimate_days_min}–{c.shipping_estimate_days_max} days
                  </p>
                )}
              </div>
              <p className="mb-3 text-xs text-slate-muted">{c.refund_conditions}</p>
              <JoinCampaignButton campaignId={c.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
