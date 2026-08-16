"use client";

import { useState, useTransition } from "react";
import { estimateLandedCost } from "./actions";
import type { LandedCostBreakdown } from "@/lib/services/landed-cost";

export function CostCalculatorForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LandedCostBreakdown | null>(null);

  const [productPriceJpy, setProductPriceJpy] = useState("");
  const [domesticShippingJpy, setDomesticShippingJpy] = useState("");
  const [serviceFeeJpy, setServiceFeeJpy] = useState("");
  const [weightG, setWeightG] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!productPriceJpy) {
      setError("Enter the product price at least");
      return;
    }

    startTransition(async () => {
      const { breakdown, error } = await estimateLandedCost({
        productPriceJpy: Number(productPriceJpy),
        domesticShippingJpy: domesticShippingJpy ? Number(domesticShippingJpy) : undefined,
        serviceFeeJpy: serviceFeeJpy ? Number(serviceFeeJpy) : undefined,
        weightG: weightG ? Number(weightG) : undefined,
      });

      if (error) {
        setError(error);
        return;
      }
      setResult(breakdown);
    });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6"
      >
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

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
              Domestic Japan shipping (¥) <span className="normal-case text-slate-muted/70">(optional)</span>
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
              Hanna service fee (¥) <span className="normal-case text-slate-muted/70">(optional)</span>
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
              Approx. weight (g) <span className="normal-case text-slate-muted/70">(to compare shipping)</span>
            </label>
            <input
              type="number"
              min="0"
              value={weightG}
              onChange={(e) => setWeightG(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Calculating..." : "Estimate cost"}
        </button>
      </form>

      {result && (
        <div className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-muted">Product</span>
              <span className="text-ink">¥{result.productPriceJpy.toLocaleString()}</span>
            </div>
            {result.domesticShippingJpy > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-muted">Domestic Japan shipping</span>
                <span className="text-ink">¥{result.domesticShippingJpy.toLocaleString()}</span>
              </div>
            )}
            {result.serviceFeeJpy > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-muted">Hanna service fee</span>
                <span className="text-ink">¥{result.serviceFeeJpy.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-sand-border pt-1 font-medium">
              <span className="text-ink">Subtotal (JPY)</span>
              <span className="text-ink">¥{result.subtotalJpy.toLocaleString()}</span>
            </div>
          </div>

          <p className="text-xs text-slate-muted">
            Exchange rate: ¥1 = R${result.exchangeRate.toFixed(4)}
            {result.exchangeRateSource === "fallback" && (
              <span className="text-vermilion"> (approximate — no live rate configured)</span>
            )}
          </p>

          <div className="rounded-md border border-indigo/30 bg-indigo/5 p-4">
            <p className="text-sm text-ink">
              Estimated Brazilian import tax: R${result.estimatedTaxLowBrl.toFixed(2)} – R$
              {result.estimatedTaxHighBrl.toFixed(2)}
            </p>
            <p className="mt-2 text-lg font-semibold text-ink">
              Total estimate: R${result.totalLowBrl.toFixed(2)} – R${result.totalHighBrl.toFixed(2)}
            </p>
          </div>

          {result.shippingComparison.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-muted">
                Shipping companies at this weight
              </p>
              <div className="space-y-1 text-sm">
                {result.shippingComparison.map((r) => (
                  <div key={r.id} className="flex justify-between">
                    <span className="text-slate-muted">{r.carrier.replace(/_/g, " ")}</span>
                    <span className="text-ink">
                      ¥{r.price_jpy.toLocaleString()} · {r.estimated_days_min}–{r.estimated_days_max} days
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-muted">{result.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
