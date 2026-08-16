"use client";

import { useState, useTransition } from "react";
import { startCheckoutAction } from "../actions";

export function CheckoutButton({ requestId, serviceTypeLabel }: { requestId: string; serviceTypeLabel: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCheckout() {
    setError(null);
    startTransition(async () => {
      const result = await startCheckoutAction(requestId, serviceTypeLabel);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.checkoutUrl) window.location.href = result.checkoutUrl;
    });
  }

  return (
    <div>
      {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <button
        type="button"
        onClick={handleCheckout}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Starting checkout..." : "Pay & confirm"}
      </button>
    </div>
  );
}
