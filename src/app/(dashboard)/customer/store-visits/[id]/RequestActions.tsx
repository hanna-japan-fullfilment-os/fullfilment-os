"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { authorizeSpendingAction, approvePurchaseAction, startCheckoutAction } from "../actions";
import type { StoreVisitRequest } from "@/lib/services/store-visit-concierge";

export function RequestActions({ request }: { request: StoreVisitRequest }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState("");

  function handleAuthorize(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!limit || Number(limit) <= 0) {
      setError("Enter a spending limit");
      return;
    }
    startTransition(async () => {
      const result = await authorizeSpendingAction(request.id, Number(limit));
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const result = await approvePurchaseAction(request.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleCheckout() {
    setError(null);
    startTransition(async () => {
      const result = await startCheckoutAction(request.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.checkoutUrl) window.location.href = result.checkoutUrl;
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {request.status === "AVAILABILITY_CONFIRMED" && (
        <form onSubmit={handleAuthorize} className="flex gap-2">
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder={`Spending limit (¥, min ${request.service_fee_jpy})`}
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <button type="submit" disabled={isPending} className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50">
            {isPending ? "Authorizing..." : "Authorize spending limit"}
          </button>
        </form>
      )}

      {request.status === "AWAITING_CUSTOMER_APPROVAL" && (
        <div>
          <p className="mb-2 text-sm text-ink">
            Observed price: ¥{request.observed_price_jpy?.toLocaleString()} + service fee ¥{request.service_fee_jpy?.toLocaleString()} = ¥
            {((request.observed_price_jpy ?? 0) + (request.service_fee_jpy ?? 0)).toLocaleString()}
          </p>
          <button type="button" onClick={handleApprove} disabled={isPending} className="rounded-md bg-sage px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-50">
            {isPending ? "Approving..." : "Approve this exact item"}
          </button>
        </div>
      )}

      {request.status === "APPROVED_FOR_PURCHASE" && (
        <button type="button" onClick={handleCheckout} disabled={isPending} className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50">
          {isPending ? "Starting checkout..." : "Pay & confirm purchase"}
        </button>
      )}

      {request.status === "PURCHASED" && <p className="text-sm text-sage">Purchased — Hanna will send it to the warehouse.</p>}
    </div>
  );
}
