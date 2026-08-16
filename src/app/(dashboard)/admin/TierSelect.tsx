"use client";

import { useState, useTransition } from "react";
import { updateUserMembershipTier } from "./actions";
import type { MembershipTier } from "@/lib/types";

const TIERS: MembershipTier[] = ["FREE", "PLUS", "CONCIERGE"];

export function TierSelect({ userId, currentTier }: { userId: string; currentTier: MembershipTier }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(tier: MembershipTier) {
    if (tier === currentTier) return;
    if (!confirm(`Change this customer's membership to ${tier}?`)) return;
    setError(null);
    startTransition(async () => {
      const result = await updateUserMembershipTier(userId, tier);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div>
      <select
        defaultValue={currentTier}
        onChange={(e) => handleChange(e.target.value as MembershipTier)}
        disabled={isPending}
        className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:opacity-50"
      >
        {TIERS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-vermilion">{error}</p>}
    </div>
  );
}
