import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { PackageStatusBadge } from "@/components/PackageStatusBadge";
import type { PackageStatus } from "@/lib/types";

interface InventoryRow {
  id: string;
  tracking_number: string | null;
  merchant: string | null;
  status: PackageStatus;
  weight_g: number | null;
  received_date: string | null;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
}

export default async function WarehouseInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const status = params.status ?? "";

  const supabase = await createClient();

  let query = supabase
    .from("packages")
    .select("id, tracking_number, merchant, status, weight_g, received_date, created_at, profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (status) {
    query = query.eq("status", status);
  }
  if (q) {
    query = query.or(`merchant.ilike.%${q}%,tracking_number.ilike.%${q}%`);
  }

  const { data: packages } = await query.returns<InventoryRow[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Inventory"
        description="All packages currently tracked in the system."
      />

      <div className="mb-6 flex items-center justify-between gap-4">
        <form className="flex flex-1 gap-2" action="/warehouse/inventory">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by merchant or tracking number"
            className="w-full max-w-sm rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <select
            name="status"
            defaultValue={status}
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            <option value="">All statuses</option>
            <option value="EXPECTED">Expected</option>
            <option value="ARRIVED">Arrived</option>
            <option value="INSPECTION">Inspection</option>
            <option value="STORED">In storage</option>
            <option value="CONSOLIDATING">Consolidating</option>
            <option value="READY_TO_SHIP">Ready to ship</option>
            <option value="SHIPPED">Shipped</option>
          </select>
          <button
            type="submit"
            className="rounded-md border border-sand-border px-3 py-2 text-sm font-medium text-ink hover:border-indigo"
          >
            Filter
          </button>
        </form>

        <Link
          href="/warehouse/inventory/new"
          className="whitespace-nowrap rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Register package
        </Link>
      </div>

      {!packages || packages.length === 0 ? (
        <EmptyState
          title="No packages match"
          body="Try a different search, or register a package that's just arrived."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Tracking</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id} className="border-b border-sand-border last:border-0 hover:bg-paper">
                  <td className="px-0 py-0">
                    <Link href={`/warehouse/inventory/${p.id}`} className="block px-4 py-3 text-ink">
                      {p.profiles?.full_name || "—"}
                      <div className="text-xs text-slate-muted">{p.profiles?.email}</div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">{p.merchant || "—"}</td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                    {p.tracking_number || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {p.weight_g ? `${(p.weight_g / 1000).toFixed(2)} kg` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <PackageStatusBadge status={p.status} />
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
