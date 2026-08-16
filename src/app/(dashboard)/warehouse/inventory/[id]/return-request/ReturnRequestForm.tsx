"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateReturnRequestAction } from "./actions";
import type { ReturnRequest, ReturnRequestStatus } from "@/lib/services/returns-inside-japan";

const STATUSES: ReturnRequestStatus[] = ["EVALUATING", "RETURN_REQUESTED", "RETURNED_TO_SELLER", "REFUND_RECEIVED", "ALTERNATIVE_CHOSEN", "CANCELLED"];

export function ReturnRequestForm({ packageId, returnRequest }: { packageId: string; returnRequest: ReturnRequest }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState<ReturnRequestStatus>(returnRequest.status);
  const [deadline, setDeadline] = useState(returnRequest.seller_return_deadline ?? "");
  const [requirements, setRequirements] = useState(returnRequest.seller_acceptance_requirements ?? "");
  const [shipping, setShipping] = useState(returnRequest.estimated_jp_return_shipping_jpy?.toString() ?? "");
  const [fee, setFee] = useState(returnRequest.hanna_handling_fee_jpy?.toString() ?? "");
  const [refund, setRefund] = useState(returnRequest.seller_refund_amount_jpy?.toString() ?? "");
  const [nonRefundable, setNonRefundable] = useState(returnRequest.non_refundable_notes ?? "");
  const [alternative, setAlternative] = useState(returnRequest.alternative_chosen ?? "");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateReturnRequestAction(packageId, returnRequest.id, {
        status,
        sellerReturnDeadline: deadline || undefined,
        sellerAcceptanceRequirements: requirements || undefined,
        estimatedJpReturnShippingJpy: shipping ? Number(shipping) : undefined,
        hannaHandlingFeeJpy: fee ? Number(fee) : undefined,
        sellerRefundAmountJpy: refund ? Number(refund) : undefined,
        nonRefundableNotes: nonRefundable || undefined,
        alternativeChosen: alternative || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ReturnRequestStatus)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          placeholder="JP return shipping (¥)"
          value={shipping}
          onChange={(e) => setShipping(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          placeholder="Hanna handling fee (¥)"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          placeholder="Seller refund (¥)"
          value={refund}
          onChange={(e) => setRefund(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <textarea
        value={requirements}
        onChange={(e) => setRequirements(e.target.value)}
        placeholder="Seller acceptance requirements"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="text"
        value={nonRefundable}
        onChange={(e) => setNonRefundable(e.target.value)}
        placeholder="Non-refundable costs note"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="text"
        value={alternative}
        onChange={(e) => setAlternative(e.target.value)}
        placeholder="Alternative chosen (if return isn't worthwhile)"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
