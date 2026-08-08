import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getAnalyticsSummary } from "@/lib/services/analytics";

const PACKAGE_STATUS_LABELS: Record<string, string> = {
  EXPECTED: "Expected",
  ARRIVED: "Arrived",
  INSPECTION: "Inspection",
  STORED: "In storage",
  CONSOLIDATING: "Consolidating",
  READY_TO_SHIP: "Ready to ship",
  SHIPPED: "Shipped",
};

const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  LABEL_CREATED: "Label created",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

export default async function AdminAnalyticsPage() {
  const supabase = await createClient();
  const summary = await getAnalyticsSummary(supabase);

  return (
    <div>
      <PageHeader eyebrow="Admin" title="Analytics" description="Volume, revenue, and operational metrics." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Customers" value={summary.totalCustomers.toLocaleString()} />
        <StatCard label="Staff" value={summary.totalStaff.toLocaleString()} />
        <StatCard label="Active consolidations" value={summary.activeConsolidationJobs.toLocaleString()} />
        <StatCard label="Total revenue" value={`¥${summary.totalRevenueJpy.toLocaleString()}`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Shipments this month" value={summary.shipmentsThisMonth.toLocaleString()} />
        <StatCard label="Revenue this month" value={`¥${summary.revenueThisMonthJpy.toLocaleString()}`} />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="rounded-lg border border-sand-border bg-white/60 p-5">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Packages by status
          </h2>
          <div className="space-y-2">
            {Object.entries(summary.packagesByStatus).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between text-sm">
                <span className="text-slate-muted">{PACKAGE_STATUS_LABELS[status] ?? status}</span>
                <span className="font-medium text-ink">{count.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-sand-border bg-white/60 p-5">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Shipments by status
          </h2>
          <div className="space-y-2">
            {Object.entries(summary.shipmentsByStatus).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between text-sm">
                <span className="text-slate-muted">{SHIPMENT_STATUS_LABELS[status] ?? status}</span>
                <span className="font-medium text-ink">{count.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">{label}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}
