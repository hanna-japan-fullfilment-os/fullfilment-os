"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createThreshold, updateThreshold } from "./actions";
import type { CustomsFormThreshold } from "@/lib/types";

export function ThresholdForm({ threshold }: { threshold?: CustomsFormThreshold }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [destinationCountry, setDestinationCountry] = useState(threshold?.destination_country ?? "");
  const [cn23ThresholdJpy, setCn23ThresholdJpy] = useState(threshold?.cn23_threshold_jpy?.toString() ?? "20000");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!destinationCountry.trim() || !cn23ThresholdJpy) {
      setError("Both fields are required");
      return;
    }

    const input = { destinationCountry, cn23ThresholdJpy: Number(cn23ThresholdJpy) };

    startTransition(async () => {
      const result = threshold ? await updateThreshold(threshold.id, input) : await createThreshold(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/customs-thresholds");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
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
          disabled={threshold?.destination_country === "DEFAULT"}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:bg-paper disabled:text-slate-muted"
          placeholder="Brazil, or DEFAULT for the fallback"
        />
        <p className="mt-1 text-xs text-slate-muted">
          Use exactly <span className="font-[family-name:var(--font-mono)]">DEFAULT</span> for the fallback
          threshold used when no country-specific row matches.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          CN23 threshold (¥)
        </label>
        <input
          type="number"
          min="0"
          value={cn23ThresholdJpy}
          onChange={(e) => setCn23ThresholdJpy(e.target.value)}
          required
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <p className="mt-1 text-xs text-slate-muted">
          Declared value strictly above this uses CN23; at or below uses CN22.
        </p>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : threshold ? "Save changes" : "Add threshold"}
      </button>
    </form>
  );
}
