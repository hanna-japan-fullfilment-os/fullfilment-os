import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DeleteProductButton } from "./DeleteProductButton";
import type { Product } from "@/lib/types";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user!.id).single();
  const isAdmin = profile?.role === "ADMIN";

  let query = supabase.from("products").select("*").order("name").limit(100);
  if (q) {
    query = query.ilike("name", `%${q}%`);
  }
  const { data: products } = await query.returns<Product[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Products"
        description="Item catalog with customs and shipping details, built up as staff receive new kinds of packages."
      />

      <div className="mb-6 flex items-center justify-between gap-4">
        <form className="flex flex-1 gap-2" action="/warehouse/products">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by name"
            className="w-full max-w-sm rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <button
            type="submit"
            className="rounded-md border border-sand-border px-3 py-2 text-sm font-medium text-ink hover:border-indigo"
          >
            Search
          </button>
        </form>

        <Link
          href="/warehouse/products/new"
          className="whitespace-nowrap rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add product
        </Link>
      </div>

      {!products || products.length === 0 ? (
        <EmptyState
          title="No products match"
          body="Add an item the first time you see it during receiving — it'll be here to match against next time."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">HS code</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Origin</th>
                <th className="px-4 py-3">Fragile</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-sand-border last:border-0">
                  <td className="px-0 py-0">
                    <Link href={`/warehouse/products/${p.id}`} className="block px-4 py-3 text-ink hover:text-indigo">
                      {p.name}
                      {p.category && <div className="text-xs text-slate-muted">{p.category}</div>}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                    {p.hs_code || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {p.weight_g ? `${(p.weight_g / 1000).toFixed(2)} kg` : "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{p.country_of_origin || "—"}</td>
                  <td className="px-4 py-3 text-slate-muted">{p.fragile ? "Yes" : "No"}</td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <DeleteProductButton productId={p.id} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
