import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listReleases } from "@/lib/services/limited-releases";

const STATUS_LABEL: Record<string, string> = {
  UPCOMING: "Upcoming",
  ENTRY_OPEN: "Entries open",
  DRAWING: "Drawing in progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export default async function LimitedReleasesPage() {
  const supabase = await createClient();
  const releases = await listReleases(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Limited-Release Command Center"
        title="Preorders, lotteries & launch windows"
        description="Enter now — if you don't win, you're automatically refunded to your Hanna Wallet."
      />

      {releases.length === 0 ? (
        <EmptyState title="No releases scheduled" body="Check back soon." />
      ) : (
        <div className="space-y-2">
          {releases.map((r) => (
            <Link key={r.id} href={`/customer/limited-releases/${r.id}`} className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-ink">{r.product_name}</p>
                  <p className="text-xs text-slate-muted">
                    Launch: {new Date(r.launch_at).toLocaleDateString()} · {r.quantity_available} available · ¥{r.price_jpy.toLocaleString()}
                  </p>
                </div>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{STATUS_LABEL[r.status]}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
