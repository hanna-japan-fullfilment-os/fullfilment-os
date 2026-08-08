"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createRate, updateRate } from "./actions";
import type { ShippingCarrier, ShippingRate } from "@/lib/types";

const CARRIERS: ShippingCarrier[] = ["JAPAN_POST_EMS", "JAPAN_POST_SURFACE", "DHL", "FEDEX"];

export function RateForm({ rate }: { rate?: ShippingRate }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [carrier, setCarrier] = useState<ShippingCarrier>(rate?.carrier ?? "JAPAN_POST_EMS");
  const [destinationCountry, setDestinationCountry] = useState(rate?.destination_country ?? "");
  const [weightMinG, setWeightMinG] = useState(rate?.weight_min_g?.toString() ?? "0");
  const [weightMaxG, setWeightMaxG] = useState(rate?.weight_max_g?.toString() ?? "");
  const [priceJpy, setPriceJpy] = useState(rate?.price_jpy?.toString() ?? "");
  const [daysMin, setDaysMin] = useState(rate?.estimated_days_min?.toString() ?? "");
  const [daysMax, setDaysMax] = useState(rate?.estimated_days_max?.toString() ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!destinationCountry.trim() || !weightMaxG || !priceJpy || !daysMin || !daysMax) {
      setError("All fields are required");
      return;
    }

    const input = {
      carrier,
      destinationCountry,
      weightMinG: Number(weightMinG),
      weightMaxG: Number(weightMaxG),
      priceJpy: Number(priceJpy),
      estimatedDaysMin: Number(daysMin),
      estimatedDaysMax: Number(daysMax),
    };

    startTransition(async () => {
      const result = rate ? await updateRate(rate.id, input) : await createRate(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/shipping-rates");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Carrier</label>
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value as ShippingCarrier)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            {CARRIERS.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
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
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Weight min (g)
          </label>
          <input
            type="number"
            min="0"
            value={weightMinG}
            onChange={(e) => setWeightMinG(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Weight max (g)
          </label>
          <input
            type="number"
            min="0"
            value={weightMaxG}
            onChange={(e) => setWeightMaxG(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Price (¥)</label>
        <input
          type="number"
          min="0"
          value={priceJpy}
          onChange={(e) => setPriceJpy(e.target.value)}
          required
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Estimated days (min)
          </label>
          <input
            type="number"
            min="1"
            value={daysMin}
            onChange={(e) => setDaysMin(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Estimated days (max)
          </label>
          <input
            type="number"
            min="1"
            value={daysMax}
            onChange={(e) => setDaysMax(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : rate ? "Save changes" : "Add rate tier"}
      </button>
    </form>
  );
}
