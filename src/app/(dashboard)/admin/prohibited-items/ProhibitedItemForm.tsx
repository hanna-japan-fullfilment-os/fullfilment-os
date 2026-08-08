"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createProhibitedItem, updateProhibitedItem } from "./actions";
import type { ProhibitedItem } from "@/lib/types";

export function ProhibitedItemForm({ item }: { item?: ProhibitedItem }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [destinationCountry, setDestinationCountry] = useState(item?.destination_country ?? "");
  const [itemPattern, setItemPattern] = useState(item?.item_pattern ?? "");
  const [reason, setReason] = useState(item?.reason ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!destinationCountry.trim() || !itemPattern.trim() || !reason.trim()) {
      setError("All fields are required");
      return;
    }

    const input = { destinationCountry, itemPattern, reason };

    startTransition(async () => {
      const result = item ? await updateProhibitedItem(item.id, input) : await createProhibitedItem(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/prohibited-items");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Destination country
        </label>
        <input
          type="text"
          value={destinationCountry}
          onChange={(e) => setDestinationCountry(e.target.value)}
          required
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          placeholder="Brazil"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Item pattern
        </label>
        <input
          type="text"
          value={itemPattern}
          onChange={(e) => setItemPattern(e.target.value)}
          required
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          placeholder="%lithium battery%"
        />
        <p className="mt-1 text-xs text-slate-muted">
          Matched as a case-insensitive substring against each package&apos;s description and merchant name — the %
          wildcards are just a convention, any text works.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Reason</label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          rows={2}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          placeholder="Why this is restricted for this destination"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : item ? "Save changes" : "Add rule"}
      </button>
    </form>
  );
}
