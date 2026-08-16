"use client";

import { useState, useTransition } from "react";
import { joinCampaignAction } from "./actions";

export function JoinCampaignButton({ campaignId }: { campaignId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");

  function handleJoin() {
    setError(null);
    startTransition(async () => {
      const result = await joinCampaignAction(campaignId, Number(quantity) || 1);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      }
    });
  }

  return (
    <div>
      {error && <p className="mb-2 text-xs text-vermilion">{error}</p>}
      <div className="flex items-center gap-2">
        <input
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="w-16 rounded-md border border-sand-border bg-white px-2 py-1 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <button
          type="button"
          onClick={handleJoin}
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Joining..." : "Join & pay"}
        </button>
      </div>
    </div>
  );
}
