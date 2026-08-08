"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markShipmentShipped, markShipmentDelivered } from "../shipping-actions";
import type { ShipmentStatus } from "@/lib/types";

export function ShipmentStatusActions({ shipmentId, status }: { shipmentId: string; status: ShipmentStatus }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleShipped() {
    setError(null);
    startTransition(async () => {
      const result = await markShipmentShipped(shipmentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDelivered() {
    setError(null);
    startTransition(async () => {
      const result = await markShipmentDelivered(shipmentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (status !== "LABEL_CREATED" && status !== "SHIPPED") {
    return null;
  }

  return (
    <div>
      {error && <p className="mb-2 text-sm text-vermilion">{error}</p>}
      {status === "LABEL_CREATED" && (
        <button
          type="button"
          onClick={handleShipped}
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Updating..." : "Mark as shipped"}
        </button>
      )}
      {status === "SHIPPED" && (
        <button
          type="button"
          onClick={handleDelivered}
          disabled={isPending}
          className="rounded-md bg-sage px-4 py-2 text-sm font-medium text-paper transition hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? "Updating..." : "Mark as delivered"}
        </button>
      )}
      <p className="mt-2 text-xs text-slate-muted">
        {status === "SHIPPED"
          ? "No carrier tracking integration is connected yet, so delivery is confirmed manually."
          : "Sends the customer an email with their tracking link."}
      </p>
    </div>
  );
}
