"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { finalizeCampaignAction } from "./actions";

export function FinalizeButtons({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleFinalize(outcome: "FINALIZED" | "CANCELLED") {
    if (outcome === "CANCELLED" && !confirm("This refunds every paid participant to their Hanna Wallet. Continue?")) {
      return;
    }
    startTransition(async () => {
      await finalizeCampaignAction(campaignId, outcome);
      router.refresh();
    });
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => handleFinalize("FINALIZED")}
        disabled={isPending}
        className="rounded-md bg-sage px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
      >
        Finalize (proceed)
      </button>
      <button
        type="button"
        onClick={() => handleFinalize("CANCELLED")}
        disabled={isPending}
        className="rounded-md border border-vermilion px-3 py-1.5 text-xs font-medium text-vermilion hover:bg-vermilion/5 disabled:opacity-50"
      >
        Cancel & refund
      </button>
    </div>
  );
}
