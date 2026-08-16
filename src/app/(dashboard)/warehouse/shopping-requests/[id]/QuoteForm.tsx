"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createQuotation, estimateLandedCostForQuote, checkPrePurchaseRisk } from "../actions";
import type { PrePurchaseRiskReport, PrePurchaseRiskHazards } from "@/lib/services/pre-purchase-risk";

export function QuoteForm({ requestId, sellerRiskAssessmentId }: { requestId: string; sellerRiskAssessmentId?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isEstimating, startEstimating] = useTransition();
  const [isChecking, startChecking] = useTransition();
  const [riskReport, setRiskReport] = useState<PrePurchaseRiskReport | null>(null);
  const [hazards, setHazards] = useState<PrePurchaseRiskHazards>({});
  const [noTrackingInJapan, setNoTrackingInJapan] = useState(false);
  const [longDomesticDeliveryExpected, setLongDomesticDeliveryExpected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [productPriceJpy, setProductPriceJpy] = useState("");
  const [domesticShippingJpy, setDomesticShippingJpy] = useState("");
  const [serviceFeeJpy, setServiceFeeJpy] = useState("");
  const [estimatedIntlShippingJpy, setEstimatedIntlShippingJpy] = useState("");
  const [estimatedImportTaxBrl, setEstimatedImportTaxBrl] = useState("");
  const [exchangeRateUsed, setExchangeRateUsed] = useState("");
  const [expectedPurchaseDate, setExpectedPurchaseDate] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");

  const totalJpy =
    (Number(productPriceJpy) || 0) +
    (Number(domesticShippingJpy) || 0) +
    (Number(serviceFeeJpy) || 0) +
    (Number(estimatedIntlShippingJpy) || 0);
  const rate = Number(exchangeRateUsed) || 0;
  const estimatedTotalBrl = totalJpy * rate + (Number(estimatedImportTaxBrl) || 0);

  const [estimatedTotalBrlLow, setEstimatedTotalBrlLow] = useState<number | null>(null);
  const [estimatedTotalBrlHigh, setEstimatedTotalBrlHigh] = useState<number | null>(null);
  const [quotationType, setQuotationType] = useState<"ESTIMATED" | "PROTECTED">("ESTIMATED");
  const [protectionPremiumJpy, setProtectionPremiumJpy] = useState("");

  // Hanna's own standing policy on what it can and cannot guarantee —
  // Section 22's own framing: "you can guarantee your own fees and
  // clearly state which components remain variable." A consistent
  // company commitment, not something negotiated per quotation.
  const GUARANTEED_COMPONENTS = ["Hanna service fee", "Domestic shipping to warehouse"];
  const VARIABLE_COMPONENTS = ["Customs/import tax", "Exchange rate", "International shipping remeasurement"];

  function handleAutoCalculate() {
    setError(null);

    if (!productPriceJpy) {
      setError("Enter the product price first");
      return;
    }

    startEstimating(async () => {
      const result = await estimateLandedCostForQuote(requestId, {
        productPriceJpy: Number(productPriceJpy),
        domesticShippingJpy: Number(domesticShippingJpy) || 0,
        serviceFeeJpy: Number(serviceFeeJpy) || 0,
        estimatedIntlShippingJpy: Number(estimatedIntlShippingJpy) || 0,
      });

      if (result.error || !result.breakdown) {
        setError(result.error ?? "Couldn't calculate an estimate");
        return;
      }

      setExchangeRateUsed(result.breakdown.exchangeRate.toFixed(4));
      // Use the midpoint of the low/high tax range as a reasonable
      // starting suggestion — staff can still adjust before sending.
      const midTaxBrl = (result.breakdown.estimatedTaxLowBrl + result.breakdown.estimatedTaxHighBrl) / 2;
      setEstimatedImportTaxBrl(midTaxBrl.toFixed(2));
      // The real low/high total range — previously computed and
      // discarded here; now kept so an ESTIMATED quotation can show
      // the actual range instead of a single point total.
      setEstimatedTotalBrlLow(result.breakdown.totalLowBrl);
      setEstimatedTotalBrlHigh(result.breakdown.totalHighBrl);
    });
  }

  function handleCheckRisk() {
    setError(null);
    startChecking(async () => {
      const result = await checkPrePurchaseRisk(requestId, hazards, sellerRiskAssessmentId, {
        noTrackingInJapan,
        longDomesticDeliveryExpected,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setRiskReport(result.result);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!productPriceJpy || !exchangeRateUsed) {
      setError("Product price and exchange rate are required");
      return;
    }

    if (quotationType === "PROTECTED" && !protectionPremiumJpy) {
      setError("A protected quotation requires a protection premium");
      return;
    }

    startTransition(async () => {
      const result = await createQuotation(requestId, {
        productPriceJpy: Number(productPriceJpy),
        domesticShippingJpy: Number(domesticShippingJpy) || 0,
        serviceFeeJpy: Number(serviceFeeJpy) || 0,
        estimatedIntlShippingJpy: Number(estimatedIntlShippingJpy) || 0,
        estimatedImportTaxBrl: Number(estimatedImportTaxBrl) || 0,
        exchangeRateUsed: rate,
        estimatedTotalBrl,
        expectedPurchaseDate: expectedPurchaseDate || undefined,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        quotationType,
        protectionPremiumJpy: quotationType === "PROTECTED" ? Number(protectionPremiumJpy) : undefined,
        guaranteedComponentLabels: quotationType === "PROTECTED" ? GUARANTEED_COMPONENTS : undefined,
        variableComponentLabels: quotationType === "PROTECTED" ? VARIABLE_COMPONENTS : undefined,
        estimatedTotalBrlLow: estimatedTotalBrlLow ?? undefined,
        estimatedTotalBrlHigh: estimatedTotalBrlHigh ?? undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Create quotation</h3>
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="rounded-md border border-sand-border bg-paper p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Pre-purchase risk report (before the customer pays)
        </p>
        <div className="grid grid-cols-4 gap-2 text-xs text-ink">
          {(
            [
              ["containsBattery", "Battery"],
              ["isFood", "Food"],
              ["isCosmetic", "Cosmetic"],
              ["isLiquid", "Liquid"],
              ["isAerosol", "Aerosol"],
              ["isAlcohol", "Alcohol"],
              ["isPerfume", "Perfume"],
              ["isPlantProduct", "Plant"],
              ["isMedication", "Medication"],
              ["isSupplement", "Supplement"],
              ["isFlammable", "Flammable"],
              ["isDangerousGoods", "Dangerous goods"],
              ["fragile", "Fragile"],
              ["isTemperatureSensitive", "Temperature-sensitive"],
              ["isPerishable", "Expiring soon"],
              ["isHighCounterfeitRiskCategory", "High counterfeit category"],
            ] as [keyof PrePurchaseRiskHazards, string][]
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={Boolean(hazards[key])}
                onChange={(e) => setHazards((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="h-3.5 w-3.5 accent-indigo"
              />
              {label}
            </label>
          ))}
        </div>

        <div className="mt-2 flex gap-4 text-xs text-ink">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={noTrackingInJapan}
              onChange={(e) => setNoTrackingInJapan(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo"
            />
            No tracking in Japan
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={longDomesticDeliveryExpected}
              onChange={(e) => setLongDomesticDeliveryExpected(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo"
            />
            Long domestic delivery expected
          </label>
        </div>

        <button
          type="button"
          onClick={handleCheckRisk}
          disabled={isChecking}
          className="mt-3 rounded-md border border-indigo px-3 py-1.5 text-xs font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isChecking ? "Checking..." : "Check risk"}
        </button>

        {riskReport && (
          <div className="mt-3 space-y-2 border-t border-sand-border pt-3 text-xs">
            <p
              className={`font-semibold ${
                riskReport.overallRating === "LOW"
                  ? "text-sage"
                  : riskReport.overallRating === "MEDIUM"
                    ? "text-indigo"
                    : "text-vermilion"
              }`}
            >
              {riskReport.summary}
            </p>
            <p className="text-ink">
              Compatible carriers:{" "}
              {riskReport.restrictionCheck.compatibleCarriers.length > 0
                ? riskReport.restrictionCheck.compatibleCarriers.map((c) => c.replace(/_/g, " ")).join(", ")
                : "none — every carrier prohibits at least one flagged hazard"}
            </p>
            {riskReport.restrictionCheck.prohibitedItemMatches.length > 0 && (
              <div>
                <p className="font-medium text-vermilion">Prohibited item matches:</p>
                {riskReport.restrictionCheck.prohibitedItemMatches.map((m, i) => (
                  <p key={i} className="text-slate-muted">
                    {m.itemPattern}: {m.reason}
                  </p>
                ))}
              </div>
            )}
            {riskReport.restrictionCheck.alternatives.length > 0 && (
              <div>
                <p className="font-medium text-ink">Notes:</p>
                {riskReport.restrictionCheck.alternatives.map((a, i) => (
                  <p key={i} className="text-slate-muted">
                    • {a}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Product price (¥)
          </label>
          <input
            type="number"
            min="0"
            value={productPriceJpy}
            onChange={(e) => setProductPriceJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Domestic Japan shipping (¥)
          </label>
          <input
            type="number"
            min="0"
            value={domesticShippingJpy}
            onChange={(e) => setDomesticShippingJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Hanna service fee (¥)
          </label>
          <input
            type="number"
            min="0"
            value={serviceFeeJpy}
            onChange={(e) => setServiceFeeJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Estimated international shipping (¥)
          </label>
          <input
            type="number"
            min="0"
            value={estimatedIntlShippingJpy}
            onChange={(e) => setEstimatedIntlShippingJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Estimated import tax (R$)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={estimatedImportTaxBrl}
            onChange={(e) => setEstimatedImportTaxBrl(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Exchange rate (¥1 = R$?)
          </label>
          <input
            type="number"
            min="0"
            step="0.0001"
            value={exchangeRateUsed}
            onChange={(e) => setExchangeRateUsed(e.target.value)}
            placeholder="0.0340"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Expected purchase date
          </label>
          <input
            type="date"
            value={expectedPurchaseDate}
            onChange={(e) => setExpectedPurchaseDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Expected delivery date
          </label>
          <input
            type="date"
            value={expectedDeliveryDate}
            onChange={(e) => setExpectedDeliveryDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleAutoCalculate}
        disabled={isEstimating || !productPriceJpy}
        className="rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo transition hover:bg-indigo/5 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isEstimating ? "Calculating..." : "Auto-calculate exchange rate & tax"}
      </button>
      <p className="text-xs text-slate-muted">
        Fills in a suggested exchange rate and import tax using Module 23&apos;s landed-cost calculator (see{" "}
        <code className="font-[family-name:var(--font-mono)]">landed_cost_rules</code> — flagged rules still
        need verification). Both fields stay editable.
      </p>

      <div className="rounded-md border border-sand-border bg-paper p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Cost guarantee (Section 22)
        </p>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              checked={quotationType === "ESTIMATED"}
              onChange={() => setQuotationType("ESTIMATED")}
              className="h-4 w-4 accent-indigo"
            />
            Estimated (shows a cost range)
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              checked={quotationType === "PROTECTED"}
              onChange={() => setQuotationType("PROTECTED")}
              className="h-4 w-4 accent-indigo"
            />
            Protected (premium, guarantees Hanna&apos;s own fees)
          </label>
        </div>

        {quotationType === "ESTIMATED" && estimatedTotalBrlLow !== null && estimatedTotalBrlHigh !== null && (
          <p className="mt-2 text-xs text-slate-muted">
            Customer will see: &quot;Final cost may vary between R${estimatedTotalBrlLow.toFixed(0)} and R$
            {estimatedTotalBrlHigh.toFixed(0)}.&quot; Run auto-calculate above to populate this range.
          </p>
        )}

        {quotationType === "PROTECTED" && (
          <div className="mt-2 space-y-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Protection premium (¥)
              </label>
              <input
                type="number"
                min="0"
                value={protectionPremiumJpy}
                onChange={(e) => setProtectionPremiumJpy(e.target.value)}
                className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <p className="text-xs text-sage">Guaranteed: {GUARANTEED_COMPONENTS.join(", ")}</p>
            <p className="text-xs text-vermilion">Still variable: {VARIABLE_COMPONENTS.join(", ")}</p>
          </div>
        )}
      </div>

      {rate > 0 && productPriceJpy && (
        <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">
          Estimated total the customer sees: R${estimatedTotalBrl.toFixed(2)}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Sending..." : "Send quotation"}
      </button>
    </form>
  );
}
