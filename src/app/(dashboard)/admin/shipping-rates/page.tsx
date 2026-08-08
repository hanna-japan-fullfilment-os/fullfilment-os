import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { TestLookup } from "./TestLookup";
import { DeleteRateButton } from "./DeleteRateButton";
import type { ShippingRate } from "@/lib/types";

export default async function ShippingRatesPage() {
  const supabase = await createClient();

  const { data: rates } = await supabase
    .from("shipping_rates")
    .select("*")
    .order("carrier")
    .order("destination_country")
    .order("weight_min_g")
    .returns<ShippingRate[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Shipping rates"
        description="Carrier price tiers by destination and weight band — read by every customer's checkout, so keep this current."
      />

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-4 flex gap-3">
            <Link
              href="/admin/shipping-rates/new"
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
            >
              Add rate tier
            </Link>
            <Link
              href="/admin/shipping-rates/import"
              className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
            >
              Bulk import
            </Link>
          </div>

          {!rates || rates.length === 0 ? (
            <EmptyState
              title="No rate tiers yet"
              body="Add tiers one at a time, or paste a carrier's rate sheet via Bulk import."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
                  <tr>
                    <th className="px-4 py-3">Carrier</th>
                    <th className="px-4 py-3">Destination</th>
                    <th className="px-4 py-3">Weight band</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.id} className="border-b border-sand-border last:border-0">
                      <td className="px-0 py-0">
                        <Link
                          href={`/admin/shipping-rates/${r.id}`}
                          className="block px-4 py-3 text-ink hover:text-indigo"
                        >
                          {r.carrier.replace(/_/g, " ")}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-muted">{r.destination_country}</td>
                      <td className="px-4 py-3 text-slate-muted">
                        {r.weight_min_g}–{r.weight_max_g} g
                      </td>
                      <td className="px-4 py-3 text-slate-muted">¥{r.price_jpy.toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-muted">
                        {r.estimated_days_min}-{r.estimated_days_max}
                      </td>
                      <td className="px-4 py-3">
                        <DeleteRateButton rateId={r.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <TestLookup />
      </div>
    </div>
  );
}
