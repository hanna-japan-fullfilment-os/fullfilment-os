"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createShipmentDraft, payForShipment } from "../../shipping-actions";
import type { CustomsPurpose, ShippingRate } from "@/lib/types";

const CUSTOMS_PURPOSES: { value: CustomsPurpose; label: string }[] = [
  { value: "SALE_OF_GOODS", label: "Sale of goods" },
  { value: "GIFT", label: "Gift" },
  { value: "SAMPLE", label: "Sample" },
  { value: "RETURNED_GOODS", label: "Returned goods" },
  { value: "COMMERCIAL", label: "Commercial" },
  { value: "DOCUMENTS", label: "Documents" },
  { value: "PERSONAL_EFFECTS", label: "Personal effects" },
];

export function CheckoutFlow({ jobId, options }: { jobId: string; options: ShippingRate[] }) {
  const router = useRouter();
  const [selectedRateId, setSelectedRateId] = useState<string | null>(options[0]?.id ?? null);
  const [customsPurpose, setCustomsPurpose] = useState<CustomsPurpose>("SALE_OF_GOODS");
  const [shipmentId, setShipmentId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [paymentNote, setPaymentNote] = useState<string | null>(null);

  const selectedRate = options.find((o) => o.id === selectedRateId) ?? null;

  // Options already come back sorted cheapest-first (see
  // getShippingOptions), so the first is always the best value.
  // "Fastest" is whichever has the lowest estimated_days_min.
  const cheapestId = options[0]?.id ?? null;
  const fastestId = options.reduce<string | null>((fastest, o) => {
    if (!fastest) return o.id;
    const fastestOption = options.find((x) => x.id === fastest)!;
    return o.estimated_days_min < fastestOption.estimated_days_min ? o.id : fastest;
  }, null);

  function handleCreateDraft() {
    setError(null);
    if (!selectedRate) {
      setError("Choose a shipping option");
      return;
    }
    startTransition(async () => {
      const result = await createShipmentDraft(jobId, selectedRate.carrier, customsPurpose);
      if (result.error) {
        setError(result.error);
        return;
      }
      setShipmentId(result.shipmentId);
    });
  }

  function handlePay() {
    if (!shipmentId) return;
    setError(null);
    startTransition(async () => {
      const result = await payForShipment(shipmentId);
      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.checkoutUrl) {
        // Real Stripe session — leave this page entirely. The shipment
        // is NOT paid yet at this point; only the webhook marks it
        // paid once Stripe confirms the charge, after the customer
        // completes checkout on Stripe's own page.
        window.location.href = result.checkoutUrl;
        return;
      }

      setPaid(true);
      setPaymentNote(
        result.mocked
          ? "This was a simulated payment — no real charge was made (no payment provider configured yet)."
          : null
      );
    });
  }

  if (paid) {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">
          Payment confirmed. Your shipment is booked.
        </p>
        {paymentNote && <p className="mt-2 text-xs text-slate-muted">{paymentNote}</p>}
        <button
          type="button"
          onClick={() => router.push("/customer/shipments")}
          className="mt-4 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          View my shipments
        </button>
      </div>
    );
  }

  if (shipmentId && selectedRate) {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <p className="text-sm text-ink">
          {selectedRate.carrier.replace(/_/g, " ")} — ¥{selectedRate.price_jpy.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-slate-muted">
          Test mode: no real payment provider is configured, so confirming here simulates a successful
          payment rather than charging a card.
        </p>
        <button
          type="button"
          onClick={handlePay}
          disabled={isPending}
          className="mt-4 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Processing..." : `Pay ¥${selectedRate.price_jpy.toLocaleString()} (test mode)`}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="space-y-2">
        {options.map((o) => (
          <label
            key={o.id}
            className={`flex cursor-pointer items-center justify-between rounded-md border px-4 py-3 text-sm transition ${
              selectedRateId === o.id ? "border-indigo bg-indigo/5" : "border-sand-border hover:border-indigo/50"
            }`}
          >
            <span className="flex items-center gap-3">
              <input
                type="radio"
                name="carrier"
                checked={selectedRateId === o.id}
                onChange={() => setSelectedRateId(o.id)}
                className="h-4 w-4 accent-indigo"
              />
              <span className="text-ink">{o.carrier.replace(/_/g, " ")}</span>
              {o.id === cheapestId && (
                <span className="rounded-full bg-sage/10 px-2 py-0.5 text-xs font-medium text-sage">
                  Best value
                </span>
              )}
              {o.id === fastestId && o.id !== cheapestId && (
                <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-xs font-medium text-indigo">
                  Fastest
                </span>
              )}
            </span>
            <span className="text-right text-slate-muted">
              <span className="block text-ink">¥{o.price_jpy.toLocaleString()}</span>
              <span className="text-xs">
                {o.estimated_days_min}-{o.estimated_days_max} days
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="mt-4">
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Reason for shipping
        </label>
        <select
          value={customsPurpose}
          onChange={(e) => setCustomsPurpose(e.target.value as CustomsPurpose)}
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {CUSTOMS_PURPOSES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-muted">Required on the customs declaration for this shipment.</p>
      </div>

      <button
        type="button"
        onClick={handleCreateDraft}
        disabled={isPending || !selectedRate}
        className="mt-4 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Booking..." : "Continue to payment"}
      </button>
    </div>
  );
}
