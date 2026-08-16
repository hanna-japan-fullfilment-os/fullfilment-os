"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markRequestPurchasing, markRequestPurchased } from "../actions";
import type { ShoppingRequestStatus } from "@/lib/types";

export function PurchaseActions({ requestId, status }: { requestId: string; status: ShoppingRequestStatus }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [merchant, setMerchant] = useState("");
  const [declaredValueJpy, setDeclaredValueJpy] = useState("");

  function handleStartPurchasing() {
    setError(null);
    startTransition(async () => {
      const result = await markRequestPurchasing(requestId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleMarkPurchased(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!trackingNumber || !merchant || !declaredValueJpy) {
      setError("Tracking number, merchant, and declared value are all required");
      return;
    }

    startTransition(async () => {
      const result = await markRequestPurchased(requestId, trackingNumber, merchant, Number(declaredValueJpy));
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (status === "APPROVED") {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <p className="mb-3 text-sm text-ink">Payment confirmed — ready to purchase.</p>
        <button
          type="button"
          onClick={handleStartPurchasing}
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Starting..." : "Start purchasing"}
        </button>
      </div>
    );
  }

  if (status === "PURCHASING") {
    return (
      <form
        onSubmit={handleMarkPurchased}
        className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6"
      >
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Mark as purchased</h3>
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <p className="text-xs text-slate-muted">
          Creates a real package in the warehouse system, linked to this request — from here it follows the normal
          receiving/consolidation/shipping flow.
        </p>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Tracking number
            </label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Purchased from
            </label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Declared value (¥)
            </label>
            <input
              type="number"
              min="0"
              value={declaredValueJpy}
              onChange={(e) => setDeclaredValueJpy(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Mark purchased"}
        </button>
      </form>
    );
  }

  return null;
}
