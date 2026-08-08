"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startPacking, confirmPacking } from "../actions";
import type { Box, ConsolidationStatus } from "@/lib/types";

export function PackingForm({
  jobId,
  status,
  boxes,
  suggestedBoxId,
  suggestedWeightG,
  needsManualReview,
}: {
  jobId: string;
  status: ConsolidationStatus;
  boxes: Box[];
  suggestedBoxId: string | null;
  suggestedWeightG: number;
  needsManualReview: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [boxId, setBoxId] = useState(suggestedBoxId ?? "");
  const [actualWeightKg, setActualWeightKg] = useState(
    suggestedWeightG > 0 ? (suggestedWeightG / 1000).toFixed(2) : ""
  );

  function handleStart() {
    setError(null);
    startTransition(async () => {
      const result = await startPacking(jobId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleConfirm() {
    setError(null);
    if (!boxId) {
      setError("Choose a box");
      return;
    }
    if (!actualWeightKg || Number(actualWeightKg) <= 0) {
      setError("Enter the actual weighed total");
      return;
    }
    startTransition(async () => {
      const result = await confirmPacking(jobId, boxId, Number(actualWeightKg));
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (status === "PACKED") {
    return (
      <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">
        This job has been packed and its packages marked ready to ship.
      </p>
    );
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {needsManualReview && (
        <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
          No active box comfortably fits this job&apos;s estimated weight and volume — pick the closest one and
          confirm with the actual weighed total, or consider a custom box outside the catalog.
        </p>
      )}

      {status === "REQUESTED" && (
        <button
          type="button"
          onClick={handleStart}
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Starting..." : "Start packing"}
        </button>
      )}

      {status === "PACKING" && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Box</label>
            <select
              value={boxId}
              onChange={(e) => setBoxId(e.target.value)}
              className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option value="">Choose a box...</option>
              {boxes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.length_cm}×{b.width_cm}×{b.height_cm} cm, max {b.max_weight_kg} kg)
                  {b.id === suggestedBoxId ? " — suggested" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Actual weight (kg)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={actualWeightKg}
              onChange={(e) => setActualWeightKg(e.target.value)}
              className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <p className="mt-1 text-xs text-slate-muted">
              Pre-filled from the packages&apos; recorded/estimated weight — overwrite with the scale reading.
            </p>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isPending}
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
          >
            {isPending ? "Confirming..." : "Confirm packed"}
          </button>
        </div>
      )}
    </div>
  );
}
