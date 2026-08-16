"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDispositionRequestAction } from "./disposition-actions";
import { createListingAction } from "./marketplace-actions";
import type { DispositionRequest, DispositionType } from "@/lib/services/disposition-requests";

const OPTIONS: { type: DispositionType; label: string; description: string }[] = [
  { type: "RELIST_JP_MARKETPLACE", label: "Relist in Japan", description: "Hanna relists it on a Japanese marketplace on your behalf" },
  { type: "SELL_TO_HANNA_CUSTOMER", label: "Sell to another customer", description: "List it for another Hanna customer to buy" },
  { type: "RETURN_TO_SELLER", label: "Return to seller", description: "Evaluate returning it to the original seller" },
  { type: "DONATE", label: "Donate", description: "Hanna donates it locally in Japan" },
  { type: "RECYCLE", label: "Recycle", description: "Responsibly recycled in Japan" },
  { type: "DISPOSE", label: "Dispose", description: "Discarded responsibly" },
  { type: "HOLD_FOR_FUTURE_SHIPMENT", label: "Hold for later", description: "Keep it in storage, decide later" },
];

const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Requested",
  IN_PROGRESS: "In progress",
  COMPLETE: "Complete",
  CANCELLED: "Cancelled",
};

export function DispositionPanel({
  packageId,
  dispositionRequest,
  hasActiveListing,
}: {
  packageId: string;
  dispositionRequest: DispositionRequest | null;
  hasActiveListing: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [price, setPrice] = useState("");

  function handleSelect(type: DispositionType) {
    setError(null);
    startTransition(async () => {
      const result = await createDispositionRequestAction(packageId, type);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleList(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!price || Number(price) <= 0) {
      setError("Enter an asking price");
      return;
    }
    startTransition(async () => {
      const result = await createListingAction(packageId, Number(price), dispositionRequest?.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (dispositionRequest?.disposition_type === "SELL_TO_HANNA_CUSTOMER" && !hasActiveListing) {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          List this item for another Hanna customer
        </h2>
        {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-xs text-vermilion">{error}</p>}
        <form onSubmit={handleList} className="flex gap-2">
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Asking price (R$)"
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            {isPending ? "Listing..." : "List it"}
          </button>
        </form>
      </div>
    );
  }

  if (dispositionRequest) {
    const chosen = OPTIONS.find((o) => o.type === dispositionRequest.disposition_type);
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Not keeping this item?
        </h2>
        <p className="text-sm text-ink">
          {chosen?.label ?? dispositionRequest.disposition_type} — <span className="text-xs text-slate-muted">{STATUS_LABEL[dispositionRequest.status]}</span>
        </p>
        {dispositionRequest.resale_fee_jpy !== null && (
          <p className="mt-1 text-xs text-slate-muted">Resale fee: ¥{dispositionRequest.resale_fee_jpy.toLocaleString()}</p>
        )}
        {dispositionRequest.proceeds_jpy !== null && (
          <p className="text-xs text-sage">Proceeds to you: ¥{dispositionRequest.proceeds_jpy.toLocaleString()}</p>
        )}
        {dispositionRequest.notes && <p className="mt-1 text-xs text-slate-muted">{dispositionRequest.notes}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Not keeping this item?
      </h2>
      <p className="mb-3 text-xs text-slate-muted">
        Instead of shipping it internationally, Hanna can help another way — and reduce waste along the way.
      </p>
      {error && <p className="mb-2 rounded-md bg-vermilion/10 px-3 py-2 text-xs text-vermilion">{error}</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {OPTIONS.map((o) => (
          <button
            key={o.type}
            type="button"
            onClick={() => handleSelect(o.type)}
            disabled={isPending}
            className="rounded-md border border-sand-border p-2 text-left text-xs hover:border-indigo/50 disabled:opacity-50"
          >
            <p className="font-medium text-ink">{o.label}</p>
            <p className="text-slate-muted">{o.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
