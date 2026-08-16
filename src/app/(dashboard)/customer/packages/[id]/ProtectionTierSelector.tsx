"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { selectTierAction } from "./protection-actions";
import type { ProtectionTier, ProtectionSelection, ProtectionTierKey } from "@/lib/services/protection-tiers";

export function ProtectionTierSelector({
  packageId,
  tiers,
  currentSelection,
}: {
  packageId: string;
  tiers: ProtectionTier[];
  currentSelection: ProtectionSelection | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSelect(tierKey: ProtectionTierKey) {
    setError(null);
    startTransition(async () => {
      const result = await selectTierAction(packageId, tierKey);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Protection tier
      </h2>
      {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-xs text-vermilion">{error}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {tiers.map((tier) => (
          <button
            key={tier.tier_key}
            type="button"
            onClick={() => handleSelect(tier.tier_key)}
            disabled={isPending}
            className={`rounded-lg border p-3 text-left transition disabled:opacity-50 ${
              currentSelection?.tier_key === tier.tier_key ? "border-indigo ring-2 ring-indigo" : "border-sand-border hover:border-indigo/50"
            }`}
          >
            <p className="text-xs font-semibold text-ink">{tier.name}</p>
            <ul className="mt-1 space-y-0.5">
              {tier.included_features.map((f, i) => (
                <li key={i} className="text-[11px] text-slate-muted">
                  • {f}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>
    </div>
  );
}
