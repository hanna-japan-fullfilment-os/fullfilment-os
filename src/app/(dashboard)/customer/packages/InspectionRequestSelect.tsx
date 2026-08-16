"use client";

import { useState, useTransition } from "react";
import { requestInspection } from "./inspection-actions";
import type { InspectionTier } from "@/lib/services/inspection";

const TIER_LABELS: Record<InspectionTier, string> = {
  FREE: "Free arrival check",
  DETAILED: "Detailed inspection",
  PREMIUM_VIDEO: "Premium video",
};

export function InspectionRequestSelect({
  packageId,
  currentTier,
}: {
  packageId: string;
  currentTier: InspectionTier | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(tier: InspectionTier) {
    setError(null);
    startTransition(async () => {
      const result = await requestInspection(packageId, tier);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div>
      <select
        defaultValue={currentTier ?? ""}
        onChange={(e) => handleChange(e.target.value as InspectionTier)}
        disabled={isPending}
        className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:opacity-50"
      >
        <option value="" disabled>
          Request inspection...
        </option>
        {(Object.keys(TIER_LABELS) as InspectionTier[]).map((t) => (
          <option key={t} value={t}>
            {TIER_LABELS[t]}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
