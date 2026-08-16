"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmRequestAction, markCompletedAction, returnToWarehouseAction } from "./actions";
import type { ServiceRequest } from "@/lib/services/service-marketplace";

export function RequestRow({ request }: { request: ServiceRequest & { customerName: string } }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [providerName, setProviderName] = useState("");
  const [priceJpy, setPriceJpy] = useState("");
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-md border border-sand-border bg-white/60 p-3">
      {error && <p className="mb-2 text-xs text-vermilion">{error}</p>}
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink">
          {request.customerName} — {request.service_type.replace(/_/g, " ")}
        </p>
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{request.status.replace(/_/g, " ")}</span>
      </div>
      {request.customer_notes && <p className="mt-1 text-xs text-slate-muted">{request.customer_notes}</p>}

      <div className="mt-2 flex flex-wrap gap-2">
        {request.status === "REQUESTED" && (
          <>
            <input
              type="text"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Provider name"
              className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <input
              type="number"
              value={priceJpy}
              onChange={(e) => setPriceJpy(e.target.value)}
              placeholder="Price (¥)"
              className="w-24 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button
              type="button"
              onClick={() => run(() => confirmRequestAction(request.id, providerName, Number(priceJpy)))}
              disabled={isPending}
              className="rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
            >
              Confirm
            </button>
          </>
        )}
        {request.status === "OUT_FOR_SERVICE" && (
          <button
            type="button"
            onClick={() => run(() => markCompletedAction(request.id))}
            disabled={isPending}
            className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
          >
            Mark service completed
          </button>
        )}
        {request.status === "COMPLETED" && (
          <button
            type="button"
            onClick={() => run(() => returnToWarehouseAction(request.id, "STORED"))}
            disabled={isPending}
            className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
          >
            Confirm returned to warehouse
          </button>
        )}
      </div>
    </div>
  );
}
