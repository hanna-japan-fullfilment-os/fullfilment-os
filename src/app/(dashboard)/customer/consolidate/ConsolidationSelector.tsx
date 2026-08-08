"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { requestConsolidation } from "../consolidation-actions";
import type { Package } from "@/lib/types";

export function ConsolidationSelector({ packages }: { packages: Package[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleSubmit() {
    setError(null);
    if (selected.size < 2) {
      setError("Select at least two packages");
      return;
    }
    startTransition(async () => {
      const result = await requestConsolidation(Array.from(selected));
      if (result.error) {
        setError(result.error);
        return;
      }
      setSelected(new Set());
      router.refresh();
    });
  }

  if (packages.length === 0) {
    return null;
  }

  const totalWeightG = packages
    .filter((p) => selected.has(p.id))
    .reduce((sum, p) => sum + (p.weight_g ?? 0), 0);

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      {error && (
        <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>
      )}

      <div className="space-y-2">
        {packages.map((p) => (
          <label
            key={p.id}
            className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition ${
              selected.has(p.id) ? "border-indigo bg-indigo/5" : "border-sand-border hover:border-indigo/50"
            }`}
          >
            <input
              type="checkbox"
              checked={selected.has(p.id)}
              onChange={() => toggle(p.id)}
              className="h-4 w-4 accent-indigo"
            />
            <span className="flex-1 text-ink">{p.merchant || "—"}</span>
            {p.description && <span className="text-xs text-slate-muted">{p.description}</span>}
            <span className="text-xs text-slate-muted">
              {p.weight_g ? `${(p.weight_g / 1000).toFixed(2)} kg` : "—"}
            </span>
          </label>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-slate-muted">
          {selected.size} selected
          {selected.size > 0 && totalWeightG > 0 && ` · ${(totalWeightG / 1000).toFixed(2)} kg total`}
        </p>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isPending || selected.size < 2}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Requesting..." : "Combine into one shipment"}
        </button>
      </div>
    </div>
  );
}
