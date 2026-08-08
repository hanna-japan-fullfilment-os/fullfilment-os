import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getTrackingUrl } from "@/lib/tracking";
import type { Shipment } from "@/lib/types";

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid — awaiting label",
  LABEL_CREATED: "Label created",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

const STATUS_COLOR: Record<string, string> = {
  PENDING_PAYMENT: "text-vermilion",
  PAID: "text-indigo",
  LABEL_CREATED: "text-indigo",
  SHIPPED: "text-sage",
  DELIVERED: "text-sage",
};

export default async function CustomerShipmentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: shipments } = await supabase
    .from("shipments")
    .select("*")
    .eq("customer_id", user!.id)
    .order("created_at", { ascending: false })
    .returns<Shipment[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Outbound"
        title="Shipments"
        description="Consolidated boxes shipped to you, with tracking."
      />

      {!shipments || shipments.length === 0 ? (
        <EmptyState
          title="No shipments yet"
          body="Once you consolidate packages, pack them, and check out, each shipment's carrier, cost, and status will show up here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Carrier</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Tracking</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    {s.carrier.replace(/_/g, " ")}
                    <div className="text-xs text-slate-muted">{s.service_level}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{(s.weight_g / 1000).toFixed(2)} kg</td>
                  <td className="px-4 py-3 text-slate-muted">¥{s.price_jpy.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${STATUS_COLOR[s.status] ?? "text-ink"}`}>
                      {STATUS_LABEL[s.status] ?? s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {s.tracking_number ? (
                      <a
                        href={getTrackingUrl(s.carrier, s.tracking_number)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-[family-name:var(--font-mono)] text-xs text-indigo hover:underline"
                      >
                        {s.tracking_number}
                      </a>
                    ) : (
                      <span className="text-xs text-slate-muted">—</span>
                    )}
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
