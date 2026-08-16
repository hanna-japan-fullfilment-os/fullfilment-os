"use client";

import { useState, useTransition } from "react";

export function BuyButton({ listingId }: { listingId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleBuy() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/v1/marketplace/listings/${listingId}/purchase`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Failed to start checkout");
        return;
      }
      if (json.data?.checkoutUrl) {
        window.location.href = json.data.checkoutUrl;
      } else {
        setError("Checkout is running in test mode — no real checkout link was generated.");
      }
    });
  }

  return (
    <div>
      {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleBuy}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Starting checkout..." : "Buy this item"}
      </button>
    </div>
  );
}
