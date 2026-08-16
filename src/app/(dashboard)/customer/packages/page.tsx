import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { PackageStatusBadge } from "@/components/PackageStatusBadge";
import { CancelPackageButton } from "./CancelPackageButton";
import { InspectionRequestSelect } from "./InspectionRequestSelect";
import { getGenericTrackingUrl } from "@/lib/tracking";
import type { Package } from "@/lib/types";

export default async function CustomerPackagesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: packages } = await supabase
    .from("packages")
    .select("*")
    .eq("customer_id", user!.id)
    .order("created_at", { ascending: false })
    .returns<Package[]>();

  const incoming = (packages ?? []).filter((p) => p.status === "EXPECTED");
  const atWarehouse = (packages ?? []).filter(
    (p) => p.status !== "EXPECTED" && p.status !== "SHIPPED"
  );
  // This is a Server Component, rendered once per request on the
  // server, not a client component subject to the re-render/hydration
  // instability react-hooks/purity is meant to catch — "days left
  // until storage deadline" needs the real current time.
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Packages"
        description="Incoming and received items at your Japan warehouse address."
      />

      <div className="mb-8 flex items-center justify-between">
        <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Incoming
        </h2>
        <Link
          href="/customer/packages/new"
          className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add tracking number
        </Link>
      </div>

      {incoming.length === 0 ? (
        <EmptyState
          title="Nothing incoming"
          body="When you buy from a Japanese store, add the tracking number here so we can watch for it."
        />
      ) : (
        <div className="mb-10 overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Tracking number</th>
                <th className="px-4 py-3">Expected</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {incoming.map((p) => (
                <tr key={p.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    <Link href={`/customer/packages/${p.id}`} className="hover:text-indigo hover:underline">
                      {p.merchant || "—"}
                    </Link>
                    {p.source === "SHOPIFY" && (
                      <span className="ml-2 rounded-full bg-sage/10 px-2 py-0.5 text-xs font-medium text-sage">
                        Your store
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-slate-muted">
                    {p.tracking_number ? (
                      <a
                        href={getGenericTrackingUrl(p.tracking_number)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo hover:underline"
                      >
                        {p.tracking_number}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {p.expected_arrival_date || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <PackageStatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <CancelPackageButton packageId={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mb-4 flex items-center justify-between font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        At the warehouse
        <Link href="/customer/consolidate" className="text-xs font-medium text-indigo hover:underline">
          Combine into a shipment
        </Link>
      </h2>

      {atWarehouse.length === 0 ? (
        <EmptyState
          title="Nothing received yet"
          body="Packages physically received at the warehouse will show up here with photos, weight, and status."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Inspection</th>
                <th className="px-4 py-3">Free storage</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {atWarehouse.map((p) => {
                const daysLeft = p.storage_free_until
                  ? Math.ceil((new Date(p.storage_free_until).getTime() - nowMs) / 86400000)
                  : null;

                return (
                  <tr key={p.id} className="border-b border-sand-border last:border-0">
                    <td className="px-4 py-3 text-ink">
                      <Link href={`/customer/packages/${p.id}`} className="hover:text-indigo hover:underline">
                        {p.merchant || "—"}
                      </Link>
                      {p.description && (
                        <div className="text-xs text-slate-muted">{p.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-muted">{p.received_date || "—"}</td>
                    <td className="px-4 py-3 text-slate-muted">
                      {p.weight_g ? `${(p.weight_g / 1000).toFixed(2)} kg` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {p.inspection_result ? (
                        <span
                          className={`text-xs font-medium ${
                            p.inspection_result === "PASSED"
                              ? "text-sage"
                              : p.inspection_result === "FAILED"
                                ? "text-vermilion"
                                : "text-slate-muted"
                          }`}
                          title={p.inspection_notes ?? undefined}
                        >
                          {p.inspection_result === "PASSED"
                            ? "Passed"
                            : p.inspection_result === "FAILED"
                              ? "Issue found"
                              : p.inspection_result === "NEEDS_REVIEW"
                                ? "Needs review"
                                : "Pending"}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-muted">—</span>
                      )}
                      <div className="mt-1">
                        <InspectionRequestSelect
                          packageId={p.id}
                          currentTier={p.requested_inspection_tier}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {daysLeft === null ? (
                        <span className="text-slate-muted">—</span>
                      ) : daysLeft < 0 ? (
                        <span className="font-medium text-vermilion">Storage period ended</span>
                      ) : daysLeft <= 7 ? (
                        <span className="font-medium text-vermilion">{daysLeft} days left</span>
                      ) : (
                        <span className="text-slate-muted">{daysLeft} days left</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <PackageStatusBadge status={p.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
