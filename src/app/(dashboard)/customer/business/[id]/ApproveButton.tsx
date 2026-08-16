"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { approvePurchaseOrderAction } from "../actions";

export function ApproveButton({ businessAccountId, poId }: { businessAccountId: string; poId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleApprove() {
    startTransition(async () => {
      await approvePurchaseOrderAction(businessAccountId, poId);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleApprove}
      disabled={isPending}
      className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
    >
      {isPending ? "Approving..." : "Approve"}
    </button>
  );
}
