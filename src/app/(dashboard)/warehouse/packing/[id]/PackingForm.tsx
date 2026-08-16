"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { startPacking, confirmPacking, type BoxAssignment } from "../actions";
import type { Box, ConsolidationStatus } from "@/lib/types";

interface BoxRow {
  key: string;
  boxId: string;
  actualWeightKg: string;
}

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
  const [rows, setRows] = useState<BoxRow[]>([
    {
      key: crypto.randomUUID(),
      boxId: suggestedBoxId ?? "",
      actualWeightKg: suggestedWeightG > 0 ? (suggestedWeightG / 1000).toFixed(2) : "",
    },
  ]);

  function addRow() {
    setRows((prev) => [...prev, { key: crypto.randomUUID(), boxId: "", actualWeightKg: "" }]);
  }

  function removeRow(key: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  }

  function updateRow(key: string, field: "boxId" | "actualWeightKg", value: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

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

    const assignments: BoxAssignment[] = [];
    for (const row of rows) {
      if (!row.boxId) {
        setError("Every box needs a box type selected");
        return;
      }
      const weight = Number(row.actualWeightKg);
      if (!row.actualWeightKg || weight <= 0) {
        setError("Every box needs its actual weighed total");
        return;
      }
      assignments.push({ boxId: row.boxId, actualWeightKg: weight });
    }

    startTransition(async () => {
      const result = await confirmPacking(jobId, assignments);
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
          No single active box comfortably fits this job&apos;s estimated weight and volume — pick the closest one
          and confirm with the actual weighed total, add a second box below if it genuinely needs to be split
          across more than one, or consider a custom box outside the catalog.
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
          <div className="space-y-3">
            {rows.map((row, i) => (
              <div key={row.key} className="flex items-end gap-3 rounded-md border border-sand-border p-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                    Box {i + 1}
                  </label>
                  <select
                    value={row.boxId}
                    onChange={(e) => updateRow(row.key, "boxId", e.target.value)}
                    className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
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
                <div className="w-36">
                  <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.actualWeightKg}
                    onChange={(e) => updateRow(row.key, "actualWeightKg", e.target.value)}
                    className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
                  />
                </div>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="mb-1 text-xs font-medium text-vermilion hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addRow}
            className="text-xs font-medium text-indigo hover:underline"
          >
            + Add another box
          </button>

          <p className="text-xs text-slate-muted">
            First row pre-filled from the packages&apos; recorded/estimated weight — overwrite with the scale
            reading. Add a second (or third) box row only if this job genuinely needs to be split across multiple
            physical boxes.
          </p>

          <div>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isPending}
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
            >
              {isPending ? "Confirming..." : "Confirm packed"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
