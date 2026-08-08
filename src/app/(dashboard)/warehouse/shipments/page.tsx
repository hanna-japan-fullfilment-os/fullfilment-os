import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getShipmentsForStaff } from "./actions";

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid — needs customs & label",
  LABEL_CREATED: "Label created",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

const STATUS_COLOR: Record<string, string> = {
  PENDING_PAYMENT: "text-slate-muted",
  PAID: "text-vermilion",
  LABEL_CREATED: "text-indigo",
  SHIPPED: "text-sage",
  DELIVERED: "text-sage",
};

export default async function WarehouseShipmentsPage() {
  const shipments = await getShipmentsForStaff();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Shipments"
        description="Paid shipments awaiting a customs declaration and label."
      />

      {shipments.length === 0 ? (
        <EmptyState
          title="No shipments yet"
          body="Once a customer checks out and pays, their shipment will show up here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Carrier</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.id} className="border-b border-sand-border last:border-0 hover:bg-paper">
                  <td className="px-0 py-0">
                    <Link href={`/warehouse/shipments/${s.id}`} className="block px-4 py-3 text-ink">
                      {s.profiles?.full_name || "—"}
                      <div className="text-xs text-slate-muted">{s.profiles?.email}</div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {s.carrier.replace(/_/g, " ")}
                    <div className="text-xs">{s.service_level}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{(s.weight_g / 1000).toFixed(2)} kg</td>
                  <td className="px-4 py-3 text-slate-muted">¥{s.price_jpy.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${STATUS_COLOR[s.status] ?? "text-ink"}`}>
                      {STATUS_LABEL[s.status] ?? s.status}
                    </span>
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
