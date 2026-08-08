import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { PackageStatusBadge } from "@/components/PackageStatusBadge";
import { getDefaultWarehouseFacility } from "@/lib/warehouse-address";
import type { Package, Shipment, WarehouseAccount } from "@/lib/types";

function computeLongestStorageDays(stored: Package[]): number {
  const now = Date.now();
  return stored.reduce((max, p) => {
    if (!p.received_date) return max;
    const days = Math.floor((now - new Date(p.received_date).getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(max, days);
  }, 0);
}

const SHIPMENT_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  LABEL_CREATED: "Label created",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
};

export default async function CustomerDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: account },
    { data: packages },
    { data: shipments },
    { data: packableJobs },
    { count: activeJobCount },
    facility,
  ] = await Promise.all([
    supabase.from("warehouse_accounts").select("*").eq("user_id", user!.id).single<WarehouseAccount>(),
    supabase
      .from("packages")
      .select("*")
      .eq("customer_id", user!.id)
      .order("created_at", { ascending: false })
      .returns<Package[]>(),
    supabase
      .from("shipments")
      .select("*")
      .eq("customer_id", user!.id)
      .order("created_at", { ascending: false })
      .returns<Shipment[]>(),
    supabase
      .from("consolidation_jobs")
      .select("id, shipments(id)")
      .eq("customer_id", user!.id)
      .eq("status", "PACKED"),
    supabase
      .from("consolidation_jobs")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", user!.id)
      .neq("status", "CANCELLED"),
    getDefaultWarehouseFacility(supabase),
  ]);

  const all = packages ?? [];
  const incoming = all.filter((p) => p.status === "EXPECTED");
  const atWarehouse = all.filter((p) => !["EXPECTED", "SHIPPED"].includes(p.status));
  const readyToShip = all.filter((p) => p.status === "READY_TO_SHIP");
  const stored = all.filter((p) => p.status === "STORED");

  const longestStorageDays = computeLongestStorageDays(stored);

  const shippableJobId = (packableJobs ?? []).find(
    (j) => !j.shipments || (Array.isArray(j.shipments) && j.shipments.length === 0)
  )?.id;

  // Module 15 rules-based automation: proactively suggest consolidating
  // when there's something to combine and nothing already in progress —
  // rather than waiting for the customer to think of it themselves.
  const showConsolidationSuggestion = stored.length >= 2 && (activeJobCount ?? 0) === 0;

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Everything moving through your Japan warehouse account."
      />

      {showConsolidationSuggestion && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-indigo/30 bg-indigo/5 px-4 py-3">
          <p className="text-sm text-ink">
            💡 You have <span className="font-semibold">{stored.length} packages</span> in storage — combining them
            into one shipment usually costs less than shipping separately.
          </p>
          <Link
            href="/customer/consolidate"
            className="whitespace-nowrap rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-indigo-deep"
          >
            Combine now
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Arriving" value={String(incoming.length)} />
        <StatCard label="At warehouse" value={String(atWarehouse.length)} />
        <StatCard label="Ready to ship" value={String(readyToShip.length)} />
        <StatCard
          label="Longest in storage"
          value={stored.length > 0 ? `${longestStorageDays}d` : "—"}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/customer/warehouse"
          className="rounded-lg border border-sand-border bg-white/60 p-4 transition hover:border-indigo"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">
            Your warehouse code
          </p>
          <span className="stamp mt-2 inline-block text-lg text-indigo">
            {account?.warehouse_code ?? "—"}
          </span>
        </Link>
      </div>

      {/* Actions */}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/customer/packages/new"
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add tracking number
        </Link>
        {stored.length >= 2 ? (
          <Link
            href="/customer/consolidate"
            className="rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo transition hover:bg-indigo hover:text-paper"
          >
            Request consolidation
          </Link>
        ) : (
          <button
            type="button"
            disabled
            title="You need at least two packages in storage to combine"
            className="cursor-not-allowed rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-slate-muted/60"
          >
            Request consolidation
          </button>
        )}
        {shippableJobId ? (
          <Link
            href={`/customer/checkout/${shippableJobId}`}
            className="rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo transition hover:bg-indigo hover:text-paper"
          >
            Ship packages
          </Link>
        ) : (
          <button
            type="button"
            disabled
            title="A consolidation job needs to be packed before you can ship it"
            className="cursor-not-allowed rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-slate-muted/60"
          >
            Ship packages
          </button>
        )}
        <a
          href={`mailto:${facility.email}`}
          className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink transition hover:border-indigo hover:text-indigo"
        >
          Contact warehouse
        </a>
      </div>

      {/* Incoming */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Incoming
          </h2>
          {incoming.length > 0 && (
            <Link href="/customer/packages" className="text-xs font-medium text-indigo hover:underline">
              View all
            </Link>
          )}
        </div>
        {incoming.length === 0 ? (
          <EmptyState
            title="Nothing incoming"
            body="Add a tracking number after you check out on a Japanese store, and we'll watch for it."
          />
        ) : (
          <PackageMiniTable packages={incoming.slice(0, 5)} />
        )}
      </section>

      {/* At warehouse */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            At the warehouse
          </h2>
          {atWarehouse.length > 0 && (
            <Link href="/customer/packages" className="text-xs font-medium text-indigo hover:underline">
              View all
            </Link>
          )}
        </div>
        {atWarehouse.length === 0 ? (
          <EmptyState
            title="Nothing received yet"
            body="Once a package physically arrives, it'll be logged here with a photo and weight."
          />
        ) : (
          <PackageMiniTable packages={atWarehouse.slice(0, 5)} />
        )}
      </section>

      {/* Shipments */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Shipments
          </h2>
          {shipments && shipments.length > 0 && (
            <Link href="/customer/shipments" className="text-xs font-medium text-indigo hover:underline">
              View all
            </Link>
          )}
        </div>
        {!shipments || shipments.length === 0 ? (
          <EmptyState
            title="No shipments yet"
            body="Once a consolidation job is packed, you can choose a carrier and check out — it'll show up here."
          />
        ) : (
          <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
            <table className="w-full text-left text-sm">
              <tbody>
                {shipments.slice(0, 5).map((s) => (
                  <tr key={s.id} className="border-b border-sand-border last:border-0">
                    <td className="px-4 py-3 text-ink">{s.carrier.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-xs text-slate-muted">
                      ¥{s.price_jpy.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-indigo">
                      {SHIPMENT_STATUS_LABEL[s.status] ?? s.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">
        {label}
      </p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-ink">
        {value}
      </p>
    </div>
  );
}

function PackageMiniTable({ packages }: { packages: Package[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
      <table className="w-full text-left text-sm">
        <tbody>
          {packages.map((p) => (
            <tr key={p.id} className="border-b border-sand-border last:border-0">
              <td className="px-4 py-3 text-ink">{p.merchant || "—"}</td>
              <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                {p.tracking_number || "—"}
              </td>
              <td className="px-4 py-3 text-right">
                <PackageStatusBadge status={p.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
