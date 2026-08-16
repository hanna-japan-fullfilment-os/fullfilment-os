"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateStatusAction } from "../actions";
import type { SourcingRequestStatus } from "../actions";

export function StatusControl({ requestId, currentStatus }: { requestId: string; currentStatus: SourcingRequestStatus }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleChange(status: SourcingRequestStatus) {
    startTransition(async () => {
      await updateStatusAction(requestId, status);
      router.refresh();
    });
  }

  return (
    <select
      defaultValue={currentStatus}
      onChange={(e) => handleChange(e.target.value as SourcingRequestStatus)}
      disabled={isPending}
      className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:opacity-50"
    >
      <option value="ACTIVE">Active</option>
      <option value="PAUSED">Paused</option>
      <option value="FULFILLED">Fulfilled</option>
      <option value="CANCELLED">Cancelled</option>
    </select>
  );
}
