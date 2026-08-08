"use client";

import { useEffect, useState } from "react";
import { searchCustomers } from "./actions";
import type { CustomerSearchResult } from "@/lib/types";

export function CustomerSearchSelect({
  onSelect,
}: {
  onSelect: (customer: CustomerSearchResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CustomerSearchResult[]>([]);
  const [selected, setSelected] = useState<CustomerSearchResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim() || selected) {
      return;
    }
    // Debounced search against the server action — this is exactly the
    // "fetch on prop change" case React's effect docs describe as a
    // legitimate use of an effect, so the setState-in-effect rule is
    // suppressed here rather than restructured around.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const timeout = setTimeout(async () => {
      const found = await searchCustomers(query);
      setResults(found);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query, selected]);

  if (selected) {
    return (
      <div className="flex items-center justify-between rounded-md border border-indigo bg-indigo/5 px-3 py-2">
        <div>
          <p className="text-sm font-medium text-ink">{selected.full_name}</p>
          <p className="text-xs text-slate-muted">
            {selected.email}
            {selected.warehouse_code && (
              <>
                {" · "}
                <span className="font-[family-name:var(--font-mono)]">{selected.warehouse_code}</span>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setQuery("");
          }}
          className="text-xs font-medium text-slate-muted hover:text-vermilion"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by name, email, or warehouse code (HJ-000001)"
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />

      {loading && <p className="mt-1 text-xs text-slate-muted">Searching...</p>}

      {!loading && query.trim() && results.length > 0 && (
        <div className="mt-1 overflow-hidden rounded-md border border-sand-border bg-white shadow-sm">
          {results.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelected(r);
                onSelect(r);
              }}
              className="flex w-full flex-col items-start border-b border-sand-border px-3 py-2 text-left last:border-0 hover:bg-paper"
            >
              <span className="text-sm text-ink">{r.full_name}</span>
              <span className="text-xs text-slate-muted">
                {r.email}
                {r.warehouse_code && (
                  <>
                    {" · "}
                    <span className="font-[family-name:var(--font-mono)]">{r.warehouse_code}</span>
                  </>
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      {!loading && query.trim() && results.length === 0 && (
        <p className="mt-1 text-xs text-slate-muted">No customers found.</p>
      )}
    </div>
  );
}
