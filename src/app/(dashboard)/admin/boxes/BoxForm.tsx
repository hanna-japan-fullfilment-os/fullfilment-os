"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createBox, updateBox } from "./actions";
import type { Box } from "@/lib/types";

export function BoxForm({ box }: { box?: Box }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(box?.name ?? "");
  const [lengthCm, setLengthCm] = useState(box?.length_cm?.toString() ?? "");
  const [widthCm, setWidthCm] = useState(box?.width_cm?.toString() ?? "");
  const [heightCm, setHeightCm] = useState(box?.height_cm?.toString() ?? "");
  const [maxWeightKg, setMaxWeightKg] = useState(box?.max_weight_kg?.toString() ?? "");
  const [costJpy, setCostJpy] = useState(box?.cost_jpy?.toString() ?? "");
  const [active, setActive] = useState(box?.active ?? true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const input = {
      name,
      lengthCm: Number(lengthCm),
      widthCm: Number(widthCm),
      heightCm: Number(heightCm),
      maxWeightKg: Number(maxWeightKg),
      costJpy: Number(costJpy),
      active,
    };

    if (!name.trim() || !lengthCm || !widthCm || !heightCm || !maxWeightKg || !costJpy) {
      setError("All fields are required");
      return;
    }

    startTransition(async () => {
      const result = box ? await updateBox(box.id, input) : await createBox(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/boxes");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          placeholder="Small, Medium, Large..."
        />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">L (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={lengthCm}
            onChange={(e) => setLengthCm(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">W (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={widthCm}
            onChange={(e) => setWidthCm(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">H (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Max weight (kg)
          </label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={maxWeightKg}
            onChange={(e) => setMaxWeightKg(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Cost (¥)
          </label>
          <input
            type="number"
            min="0"
            value={costJpy}
            onChange={(e) => setCostJpy(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="h-4 w-4 accent-indigo"
        />
        Active (available for packing)
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : box ? "Save changes" : "Add box"}
      </button>
    </form>
  );
}
