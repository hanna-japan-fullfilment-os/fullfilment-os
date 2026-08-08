"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkReplaceRatesForCarrier } from "../actions";
import type { ShippingCarrier } from "@/lib/types";

const CARRIERS: ShippingCarrier[] = ["JAPAN_POST_EMS", "JAPAN_POST_SURFACE", "DHL", "FEDEX"];

const PLACEHOLDER = `Brazil,0,500,3200,5,8
Brazil,501,1000,4600,5,8
Brazil,1001,2000,6200,5,8`;

export function BulkImportForm() {
  const router = useRouter();
  const [carrier, setCarrier] = useState<ShippingCarrier>("JAPAN_POST_EMS");
  const [csvText, setCsvText] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!csvText.trim()) {
      setError("Paste some rows first");
      return;
    }

    if (
      !confirm(
        `This replaces ALL existing rate tiers for ${carrier.replace(/_/g, " ")}, across every destination. Continue?`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await bulkReplaceRatesForCarrier(carrier, csvText);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSuccess(`Replaced with ${result.imported} rate tier${result.imported === 1 ? "" : "s"}.`);
      setCsvText("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {success && <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">{success}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Carrier</label>
        <select
          value={carrier}
          onChange={(e) => setCarrier(e.target.value as ShippingCarrier)}
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {CARRIERS.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-muted">
          Every existing tier for this carrier — across all destinations — will be deleted and replaced with what
          you paste below.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Rate sheet (CSV, no header)
        </label>
        <p className="mt-1 text-xs text-slate-muted">
          Columns: destination_country, weight_min_g, weight_max_g, price_jpy, estimated_days_min,
          estimated_days_max
        </p>
        <textarea
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          rows={8}
          placeholder={PLACEHOLDER}
          className="mt-2 w-full rounded-md border border-sand-border bg-white px-3 py-2 font-[family-name:var(--font-mono)] text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-vermilion px-4 py-2 text-sm font-medium text-paper transition hover:opacity-90 disabled:opacity-50"
      >
        {isPending ? "Replacing..." : "Replace carrier's rate tiers"}
      </button>
    </form>
  );
}
