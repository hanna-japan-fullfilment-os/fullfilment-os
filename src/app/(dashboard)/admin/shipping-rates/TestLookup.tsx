"use client";

import { useState, useTransition } from "react";
import { testLookup } from "./actions";
import type { ShippingRate } from "@/lib/types";

export function TestLookup() {
  const [country, setCountry] = useState("Brazil");
  const [weightG, setWeightG] = useState("3200");
  const [results, setResults] = useState<ShippingRate[] | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const found = await testLookup(country, Number(weightG));
      setResults(found);
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-5">
      <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Test lookup</h3>
      <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Country</label>
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="mt-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Weight (g)</label>
          <input
            type="number"
            min="1"
            value={weightG}
            onChange={(e) => setWeightG(e.target.value)}
            className="mt-1 w-28 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md border border-sand-border px-3 py-2 text-sm font-medium text-ink hover:border-indigo disabled:opacity-50"
        >
          {isPending ? "Looking up..." : "Look up"}
        </button>
      </form>

      {results !== null && (
        <div className="mt-4">
          {results.length === 0 ? (
            <p className="text-sm text-slate-muted">No matching rate tiers.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {results.map((r) => (
                <li key={r.id} className="flex items-center justify-between">
                  <span className="text-ink">{r.carrier.replace(/_/g, " ")}</span>
                  <span className="text-slate-muted">
                    ¥{r.price_jpy.toLocaleString()} · {r.estimated_days_min}-{r.estimated_days_max}d
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
