import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getInspectionQueue } from "@/lib/services/inspection";

const TIER_LABELS: Record<string, string> = {
  FREE: "Free arrival check",
  DETAILED: "Detailed inspection",
  PREMIUM_VIDEO: "Premium video",
};

export default async function InspectionQueuePage() {
  const supabase = await createClient();
  const queue = await getInspectionQueue(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Inspection queue"
        description="Packages with a customer-requested inspection tier."
      />

      {queue.length === 0 ? (
        <EmptyState title="Nothing queued" body="Customer inspection requests will appear here." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Requested tier</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {queue.map((item) => (
                <tr key={item.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">{item.profiles?.full_name || item.profiles?.email || "—"}</td>
                  <td className="px-4 py-3 text-slate-muted">{item.merchant || item.description || "—"}</td>
                  <td className="px-4 py-3 text-indigo">{TIER_LABELS[item.requested_inspection_tier]}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/warehouse/inventory/${item.id}/inspect`}
                      className="text-xs font-medium text-indigo hover:underline"
                    >
                      Inspect →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
