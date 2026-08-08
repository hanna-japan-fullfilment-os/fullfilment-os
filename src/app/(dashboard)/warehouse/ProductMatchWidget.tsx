"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { matchProductByName, saveProductAlias } from "./products/actions";
import { linkProductToPackage } from "./actions";
import type { Product } from "@/lib/types";

export function ProductMatchWidget({
  packageId,
  linkedProduct,
}: {
  packageId: string;
  linkedProduct: Product | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    matchProductByName(value).then((found) => {
      setResults(found);
      setLoading(false);
    });
  }

  function handleLink(product: Product) {
    setError(null);
    const searchTerm = query.trim();
    startTransition(async () => {
      const result = await linkProductToPackage(packageId, product.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      // Customs Description Library: if staff found this product by
      // searching different words than its own catalog name, remember
      // that phrasing — next time someone searches the same term, this
      // product comes up directly instead of needing a fuzzy ilike hit.
      if (searchTerm && searchTerm.toLowerCase() !== product.name.toLowerCase()) {
        await saveProductAlias(product.id, searchTerm);
      }
      setQuery("");
      setResults([]);
      router.refresh();
    });
  }

  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
        Matched product
      </label>

      {linkedProduct && (
        <div className="mt-1 flex items-center justify-between rounded-md border border-sage/30 bg-sage/5 px-3 py-2">
          <div>
            <p className="text-sm text-ink">{linkedProduct.name}</p>
            {linkedProduct.hs_code && (
              <p className="font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                {linkedProduct.hs_code}
              </p>
            )}
          </div>
          <span className="text-xs font-medium text-sage">Linked</span>
        </div>
      )}

      <div className="relative mt-2">
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder={linkedProduct ? "Search to link a different product" : "Search the product catalog"}
          className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
        {loading && <p className="mt-1 text-xs text-slate-muted">Searching...</p>}

        {!loading && query.trim() && results.length === 0 && (
          <p className="mt-1 text-xs text-slate-muted">
            No matches. It might not be in the catalog yet — add it from the Products page.
          </p>
        )}

        {!loading && results.length > 0 && (
          <div className="mt-1 overflow-hidden rounded-md border border-sand-border bg-white shadow-sm">
            {results.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={isPending}
                onClick={() => handleLink(p)}
                className="flex w-full items-center justify-between border-b border-sand-border px-3 py-2 text-left text-sm last:border-0 hover:bg-paper disabled:opacity-50"
              >
                <span className="text-ink">{p.name}</span>
                <span className="text-xs font-medium text-indigo">Link</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
