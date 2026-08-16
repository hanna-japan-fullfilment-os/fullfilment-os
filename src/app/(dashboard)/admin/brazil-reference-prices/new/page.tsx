"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PageHeader } from "@/components/PageHeader";
import { createBrazilReferencePrice } from "../actions";

export default function NewBrazilReferencePricePage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [productName, setProductName] = useState("");
  const [priceBrlLow, setPriceBrlLow] = useState("");
  const [priceBrlHigh, setPriceBrlHigh] = useState("");
  const [sourceDescription, setSourceDescription] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!productName || !priceBrlLow || !priceBrlHigh) {
      setError("Product name and both price bounds are required");
      return;
    }

    startTransition(async () => {
      const result = await createBrazilReferencePrice({
        productName,
        priceBrlLow: Number(priceBrlLow),
        priceBrlHigh: Number(priceBrlHigh),
        sourceDescription: sourceDescription || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/brazil-reference-prices");
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Admin" title="Add a Brazil reference price" />
      <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Product name <span className="normal-case text-slate-muted/70">(matches by exact text against price observations)</span>
          </label>
          <input
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Price low (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={priceBrlLow}
              onChange={(e) => setPriceBrlLow(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Price high (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={priceBrlHigh}
              onChange={(e) => setPriceBrlHigh(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Source <span className="normal-case text-slate-muted/70">(where this was researched)</span>
          </label>
          <input
            type="text"
            value={sourceDescription}
            onChange={(e) => setSourceDescription(e.target.value)}
            placeholder="Mercado Livre, checked 3 listings, Aug 2026"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Add reference price"}
        </button>
      </form>
    </div>
  );
}
