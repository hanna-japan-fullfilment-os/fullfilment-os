"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { searchShopifyProducts, linkShopifyProduct, unlinkShopifyProduct, type ShopifyProductSearchResult } from "./actions";

export function ShopifyLinkWidget({
  productId,
  linkedShopifyProductId,
  linkedShopifyVariantId,
}: {
  productId: string;
  linkedShopifyProductId: string | null;
  linkedShopifyVariantId: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShopifyProductSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleQueryChange(value: string) {
    setQuery(value);
    setError(null);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    searchShopifyProducts(value).then((result) => {
      setResults(result.results);
      setError(result.error);
      setLoading(false);
    });
  }

  function handleLink(result: ShopifyProductSearchResult) {
    setError(null);
    startTransition(async () => {
      const linkResult = await linkShopifyProduct(productId, result.productId, result.variantId);
      if (linkResult.error) {
        setError(linkResult.error);
        return;
      }
      setQuery("");
      setResults([]);
      router.refresh();
    });
  }

  function handleUnlink() {
    setError(null);
    startTransition(async () => {
      const result = await unlinkShopifyProduct(productId);
      if (result.error) setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <h3 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Shopify link
      </h3>

      {linkedShopifyProductId ? (
        <div className="flex items-center justify-between rounded-md border border-sage/30 bg-sage/5 px-3 py-2">
          <div>
            <p className="text-sm text-ink">Linked to Shopify variant</p>
            <p className="font-[family-name:var(--font-mono)] text-xs text-slate-muted">
              product {linkedShopifyProductId} · variant {linkedShopifyVariantId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleUnlink}
            disabled={isPending}
            className="text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
          >
            Unlink
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search your Shopify store's products"
            className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />

          {loading && <p className="mt-1 text-xs text-slate-muted">Searching...</p>}
          {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}

          {!loading && !error && query.trim() && results.length === 0 && (
            <p className="mt-1 text-xs text-slate-muted">No matches in your Shopify catalog.</p>
          )}

          {!loading && results.length > 0 && (
            <div className="mt-1 overflow-hidden rounded-md border border-sand-border bg-white shadow-sm">
              {results.map((r) => (
                <button
                  key={r.variantId}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLink(r)}
                  className="flex w-full items-center justify-between border-b border-sand-border px-3 py-2 text-left text-sm last:border-0 hover:bg-paper disabled:opacity-50"
                >
                  <span className="text-ink">
                    {r.title}
                    {r.variantTitle !== "Default Title" && (
                      <span className="text-slate-muted"> — {r.variantTitle}</span>
                    )}
                  </span>
                  <span className="text-xs font-medium text-indigo">Link</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="mt-3 text-xs text-slate-muted">
        Linking pulls the product&apos;s HS code, weight, and dimensions into any future Shopify order automatically —
        see Module 16. Requires <code className="font-[family-name:var(--font-mono)]">SHOPIFY_ADMIN_API_ACCESS_TOKEN</code>{" "}
        to be configured.
      </p>
    </div>
  );
}
