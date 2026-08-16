import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DeleteButton } from "./DeleteButton";

interface BrazilReferencePriceRow {
  id: string;
  product_name: string;
  price_brl_low: number;
  price_brl_high: number;
  source_description: string | null;
  last_reviewed_at: string;
}

export default async function BrazilReferencePricesPage() {
  const supabase = await createClient();
  const { data: prices } = await supabase
    .from("brazil_reference_prices")
    .select("*")
    .order("last_reviewed_at", { ascending: false })
    .returns<BrazilReferencePriceRow[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Brazil reference prices"
        description="Manual research only — this build has no live or historical access to Brazilian marketplace data. A real number only once someone has actually looked it up."
      />

      <div className="mb-6">
        <Link
          href="/admin/brazil-reference-prices/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          + Add reference price
        </Link>
      </div>

      {!prices || prices.length === 0 ? (
        <EmptyState title="No reference prices yet" body="Add the first one." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Range (R$)</th>
                <th className="px-4 py-3">Last reviewed</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {prices.map((p) => (
                <tr key={p.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">{p.product_name}</td>
                  <td className="px-4 py-3 text-ink">
                    R${p.price_brl_low.toFixed(0)}–{p.price_brl_high.toFixed(0)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-muted">{p.last_reviewed_at}</td>
                  <td className="px-4 py-3 text-xs text-slate-muted">{p.source_description || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <DeleteButton id={p.id} />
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
