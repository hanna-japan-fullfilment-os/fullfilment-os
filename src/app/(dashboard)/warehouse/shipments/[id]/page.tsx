import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { GenerateDeclarationButton } from "./GenerateDeclarationButton";
import { CreateLabelButton } from "./CreateLabelButton";
import { PrintQueue } from "./PrintQueue";
import { ShipmentStatusActions } from "./ShipmentStatusActions";
import { getSignedDocumentUrl } from "../label-actions";
import { getPrintJobsForShipment } from "../shipping-actions";
import type { CustomsDeclaration, Profile, Shipment } from "@/lib/types";

interface ShipmentWithCustomer extends Shipment {
  profiles: Profile | null;
}

export default async function ShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: shipment }, { data: declaration }] = await Promise.all([
    supabase
      .from("shipments")
      .select("*, profiles(*)")
      .eq("id", id)
      .single<ShipmentWithCustomer>(),
    supabase.from("customs_declarations").select("*").eq("shipment_id", id).maybeSingle<CustomsDeclaration>(),
  ]);

  if (!shipment) {
    notFound();
  }

  const labelUrl = shipment.label_url ? await getSignedDocumentUrl(shipment.label_url) : null;
  const packingSlipUrl = shipment.packing_slip_url
    ? await getSignedDocumentUrl(shipment.packing_slip_url)
    : null;
  const printJobs = shipment.tracking_number ? await getPrintJobsForShipment(shipment.id) : [];

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Shipments"
        title={shipment.profiles?.full_name || "Shipment"}
        description={`${shipment.carrier.replace(/_/g, " ")} (${shipment.service_level}) · ${(shipment.weight_g / 1000).toFixed(2)} kg · ¥${shipment.price_jpy.toLocaleString()} · destination: ${shipment.profiles?.country || "unknown"}`}
      />

      <div className="mb-8 rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Customs declaration
        </h2>

        {!declaration ? (
          <div>
            <p className="mb-4 text-sm text-slate-muted">
              No declaration generated yet. This pulls HS codes, customs descriptions, and declared values from
              each package&apos;s matched product.
            </p>
            <GenerateDeclarationButton shipmentId={shipment.id} hasExisting={false} />
          </div>
        ) : (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="stamp text-sm text-indigo">{declaration.form_type}</span>
              <span className="text-sm text-slate-muted">
                Total declared value: ¥{declaration.total_value_jpy.toLocaleString()}
              </span>
              <span className="text-xs text-slate-muted">
                Generated {new Date(declaration.generated_at).toLocaleString()}
              </span>
            </div>

            {declaration.has_prohibited_items && (
              <p className="mb-4 rounded-md border border-vermilion bg-vermilion/10 px-3 py-2 text-sm font-medium text-vermilion">
                ⚠ This shipment contains at least one item flagged as prohibited for its destination. It cannot be
                shipped as-is — a label cannot be created until this is resolved (remove the item, or confirm it&apos;s
                actually allowed and update the prohibited-items list).
              </p>
            )}

            {declaration.needs_manual_review && (
              <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
                One or more line items are missing a matched product (no HS code / customs description) — review
                and match them before this declaration is finalized for shipping.
              </p>
            )}

            <div className="overflow-hidden rounded-lg border border-sand-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-sand-border bg-paper text-xs uppercase tracking-wide text-slate-muted">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">HS code</th>
                    <th className="px-3 py-2">Origin</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2">Weight</th>
                    <th className="px-3 py-2">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {declaration.line_items.map((item) => (
                    <tr
                      key={item.package_id}
                      className={`border-b border-sand-border last:border-0 ${item.prohibited ? "bg-vermilion/5" : ""}`}
                    >
                      <td className="px-3 py-2">
                        <span className="text-ink">{item.description || item.merchant || "—"}</span>
                        {item.prohibited && (
                          <span className="ml-2 text-xs font-semibold text-vermilion" title={item.prohibited_reason ?? undefined}>
                            prohibited
                          </span>
                        )}
                        {item.needs_review && (
                          <span className="ml-2 text-xs font-medium text-vermilion">needs review</span>
                        )}
                        {item.prohibited && item.prohibited_reason && (
                          <div className="mt-0.5 text-xs text-vermilion">{item.prohibited_reason}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                        {item.hs_code || "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-muted">{item.country_of_origin || "—"}</td>
                      <td className="px-3 py-2 text-slate-muted">{item.quantity}</td>
                      <td className="px-3 py-2 text-slate-muted">
                        {item.weight_g ? `${(item.weight_g / 1000).toFixed(2)} kg` : "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-muted">¥{item.value_jpy.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4">
              <GenerateDeclarationButton shipmentId={shipment.id} hasExisting={true} />
            </div>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Shipping label
        </h2>

        {shipment.status === "PENDING_PAYMENT" ? (
          <p className="text-sm text-slate-muted">Waiting on customer payment before a label can be created.</p>
        ) : shipment.tracking_number ? (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="stamp text-sm text-indigo">{shipment.tracking_number}</span>
              {shipment.api_status === "MOCKED" && (
                <span className="rounded-full bg-vermilion/10 px-2.5 py-0.5 text-xs font-medium text-vermilion">
                  Test label — no real Japan Post API configured
                </span>
              )}
            </div>
            <div className="flex gap-3">
              {labelUrl && (
                <a
                  href={labelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
                >
                  Download label (4×6)
                </a>
              )}
              {packingSlipUrl && (
                <a
                  href={packingSlipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
                >
                  Download packing slip
                </a>
              )}
            </div>
          </div>
        ) : !declaration ? (
          <p className="text-sm text-slate-muted">Generate a customs declaration first.</p>
        ) : declaration.has_prohibited_items ? (
          <p className="text-sm font-medium text-vermilion">
            This shipment contains a prohibited item — resolve that before a label can be created.
          </p>
        ) : declaration.needs_manual_review ? (
          <p className="text-sm text-vermilion">
            The customs declaration above still needs manual review before a label can be created.
          </p>
        ) : !shipment.profiles?.address_line1 ? (
          <p className="text-sm text-vermilion">
            This customer hasn&apos;t entered a shipping address on their Profile page yet — a label can&apos;t be
            created without one.
          </p>
        ) : (
          <CreateLabelButton shipmentId={shipment.id} />
        )}
      </div>

      {shipment.tracking_number && (
        <div className="mb-8 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Print
          </h2>
          <PrintQueue
            shipmentId={shipment.id}
            hasLabel={!!shipment.label_url}
            hasPackingSlip={!!shipment.packing_slip_url}
            initialJobs={printJobs}
          />
        </div>
      )}

      {(shipment.status === "LABEL_CREATED" || shipment.status === "SHIPPED" || shipment.status === "DELIVERED") && (
        <div className="rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Fulfillment status
          </h2>
          <div className="mb-4 space-y-1 text-xs text-slate-muted">
            {shipment.shipped_at && <p>Shipped: {new Date(shipment.shipped_at).toLocaleString()}</p>}
            {shipment.delivered_at && <p>Delivered: {new Date(shipment.delivered_at).toLocaleString()}</p>}
          </div>
          <ShipmentStatusActions shipmentId={shipment.id} status={shipment.status} />
        </div>
      )}
    </div>
  );
}
