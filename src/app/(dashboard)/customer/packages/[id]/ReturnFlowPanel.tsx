"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { createReturnRequestAction } from "./return-actions";
import type { ReturnRequest } from "@/lib/services/returns-inside-japan";

function brl(v: number | null): string {
  return v !== null ? `R$${v.toFixed(2)}` : "—";
}
function jpy(v: number | null): string {
  return v !== null ? `¥${v.toLocaleString()}` : "not yet set";
}

export function ReturnFlowPanel({
  packageId,
  returnRequest,
  originalPaidBrl,
}: {
  packageId: string;
  returnRequest: ReturnRequest | null;
  originalPaidBrl: number | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleStart() {
    startTransition(async () => {
      await createReturnRequestAction(packageId);
      router.refresh();
    });
  }

  if (!returnRequest) {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Return this item while it&apos;s still in Japan
        </h2>
        <p className="mb-3 text-xs text-slate-muted">
          Returning to the seller in Japan is generally easier and cheaper than shipping internationally first.
        </p>
        <button
          type="button"
          onClick={handleStart}
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Starting..." : "Evaluate a return"}
        </button>
      </div>
    );
  }

  const jpyToBrlRough = (jpyAmount: number | null) => (jpyAmount !== null ? jpyAmount * 0.034 : null);
  const netRefundJpy =
    returnRequest.seller_refund_amount_jpy !== null
      ? returnRequest.seller_refund_amount_jpy - (returnRequest.estimated_jp_return_shipping_jpy ?? 0) - (returnRequest.hanna_handling_fee_jpy ?? 0)
      : null;

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Return status</h2>
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{returnRequest.status.replace(/_/g, " ")}</span>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-slate-muted">Seller return deadline</dt>
          <dd className="text-ink">{returnRequest.seller_return_deadline ?? "not yet set"}</dd>
        </div>
        <div>
          <dt className="text-slate-muted">Return shipping (JP)</dt>
          <dd className="text-ink">{jpy(returnRequest.estimated_jp_return_shipping_jpy)}</dd>
        </div>
        <div>
          <dt className="text-slate-muted">Hanna handling fee</dt>
          <dd className="text-ink">{jpy(returnRequest.hanna_handling_fee_jpy)}</dd>
        </div>
        <div>
          <dt className="text-slate-muted">Seller refund</dt>
          <dd className="text-ink">{jpy(returnRequest.seller_refund_amount_jpy)}</dd>
        </div>
        <div>
          <dt className="text-slate-muted">Net back to you (est.)</dt>
          <dd className="font-medium text-sage">
            {netRefundJpy !== null ? `${jpy(netRefundJpy)} (≈ ${brl(jpyToBrlRough(netRefundJpy))})` : "—"}
          </dd>
        </div>
        {originalPaidBrl !== null && (
          <div>
            <dt className="text-slate-muted">What you originally paid</dt>
            <dd className="text-ink">{brl(originalPaidBrl)}</dd>
          </div>
        )}
      </dl>

      {returnRequest.seller_acceptance_requirements && (
        <p className="mt-3 text-xs text-slate-muted">
          <span className="font-medium text-ink">Seller requires:</span> {returnRequest.seller_acceptance_requirements}
        </p>
      )}
      {returnRequest.non_refundable_notes && (
        <p className="mt-1 text-xs text-vermilion">{returnRequest.non_refundable_notes}</p>
      )}
      {returnRequest.alternative_chosen && (
        <p className="mt-2 rounded-md bg-indigo/5 px-2 py-1 text-xs text-indigo">
          Alternative chosen: {returnRequest.alternative_chosen}
        </p>
      )}
    </div>
  );
}
