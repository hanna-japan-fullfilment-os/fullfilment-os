import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FinalizeButtons } from "./FinalizeButtons";
import { listAllCampaignsForStaff } from "@/lib/services/group-buy";

export default async function StaffGroupBuysPage() {
  const supabase = await createClient();
  const campaigns = await listAllCampaignsForStaff(supabase);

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
      <PageHeader eyebrow="Warehouse" title="Community group buys" />
      <div className="mb-6">
        <Link
          href="/warehouse/group-buys/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep"
        >
          + New campaign
        </Link>
      </div>

      {withCounts.length === 0 ? (
        <EmptyState title="No campaigns yet" body="Create the first one." />
      ) : (
        <div className="space-y-3">
          {withCounts.map((c) => (
            <div key={c.id} className="rounded-lg border border-sand-border bg-white/60 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-ink">{c.title}</p>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{c.status}</span>
              </div>
              <p className="mb-3 text-xs text-slate-muted">
                {c.paidCount}/{c.min_participants} minimum · deadline {c.deadline}
              </p>
              {(c.status === "OPEN" || c.status === "MINIMUM_MET") && <FinalizeButtons campaignId={c.id} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
