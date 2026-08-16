"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setShippingPreference } from "./actions";
import type { SmartBoxPlan } from "@/lib/services/smart-box";
import type { ShippingPriorityPreference } from "@/lib/types";

const LABEL_STYLES: Record<string, string> = {
  CHEAPEST: "border-sage/40 bg-sage/5",
  SAFEST: "border-indigo/40 bg-indigo/5",
  FASTEST: "border-vermilion/40 bg-vermilion/5",
};

// Section 59: "Never simply display: Product cannot be shipped. Show:
// This product appears to contain an aerosol propellant..." — the
// same plain-language phrasing pattern, applied to every category
// checkProductRestrictions (Module 27/77) can actually detect.
const CATEGORY_EXPLANATION: Record<string, string> = {
  AEROSOL: "an aerosol propellant",
  BATTERY: "a battery",
  LIQUID: "a liquid",
  FOOD: "a food item",
  ALCOHOL_COSMETIC: "alcohol",
  PERFUME: "fragrance/perfume",
  PLANT: "plant material",
  ANIMAL_PRODUCT: "animal-derived material",
  MAGNET: "a magnet",
  DANGEROUS_GOODS: "dangerous goods",
  MEDICATION: "medication",
  SUPPLEMENT: "a supplement",
  FLAMMABLE: "flammable material",
};

export function SmartBoxView({ plan }: { plan: SmartBoxPlan }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [preference, setPreference] = useState<ShippingPriorityPreference>(plan.customerPreference);

  function handlePreferenceChange(value: ShippingPriorityPreference) {
    setPreference(value);
    startTransition(async () => {
      await setShippingPreference(value);
      router.refresh();
    });
  }

  if (plan.error) {
    return <p className="rounded-md bg-indigo/5 px-3 py-2 text-sm text-indigo">{plan.error}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <p className="text-sm text-ink">
          {plan.packageCount} package{plan.packageCount === 1 ? "" : "s"} currently in your warehouse, ready to
          ship.
        </p>
        <div className="mt-3">
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Default priority
          </label>
          <select
            value={preference}
            onChange={(e) => handlePreferenceChange(e.target.value as ShippingPriorityPreference)}
            disabled={isPending}
            className="mt-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo disabled:opacity-50"
          >
            <option value="CHEAPEST">Cheapest</option>
            <option value="SAFEST">Safest</option>
            <option value="FASTEST">Fastest</option>
          </select>
        </div>
      </div>

      {plan.restrictions && plan.restrictions.hasAnyBlocker && (
        <div className="rounded-md bg-vermilion/10 px-4 py-3 text-sm text-vermilion">
          <p className="font-semibold">
            {plan.restrictions.flaggedCategories.length > 0
              ? `This shipment appears to contain ${plan.restrictions.flaggedCategories
                  .map((c) => CATEGORY_EXPLANATION[c] ?? c.toLowerCase())
                  .join(", ")}.`
              : "Something in your warehouse needs attention before shipping."}
          </p>
          {plan.restrictions.prohibitedItemMatches.map((m, i) => (
            <p key={i} className="mt-1 text-xs">
              {m.itemPattern}: {m.reason}
              {m.needsVerification && " (this rule hasn't been freshly re-checked against current official guidance — staff can confirm)"}
            </p>
          ))}
          {plan.restrictions.compatibleCarriers.length === 0 && (
            <p className="mt-1 text-xs">No carrier currently accepts everything in this set as-is.</p>
          )}
        </div>
      )}

      {plan.restrictions?.needsHumanReview && plan.restrictions.reviewReason && (
        <div className="rounded-md bg-paper px-4 py-3 text-xs text-slate-muted">{plan.restrictions.reviewReason}</div>
      )}

      {plan.restrictions && plan.restrictions.alternatives.length > 0 && (
        <div className="rounded-md bg-indigo/5 px-4 py-3 text-xs text-indigo">
          <p className="mb-1 font-medium">
            Hanna found {plan.restrictions.alternatives.length} alternative{plan.restrictions.alternatives.length !== 1 ? "s" : ""}:
          </p>
          {plan.restrictions.alternatives.map((a, i) => (
            <p key={i}>• {a}</p>
          ))}
        </div>
      )}

      {plan.recommendations.separateShippingEstimateJpy !== null && plan.recommendations.bestSavingsJpy !== null && (
        <div className="rounded-md border border-sage/40 bg-sage/5 p-4">
          <p className="text-sm text-ink">
            Shipping separately would cost an estimated{" "}
            <span className="font-semibold">¥{plan.recommendations.separateShippingEstimateJpy.toLocaleString()}</span>.
          </p>
          <p className="mt-1 text-sm font-semibold text-sage">
            Consolidating everything saves an estimated ¥{plan.recommendations.bestSavingsJpy.toLocaleString()}.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {plan.recommendations.scenarios.map((s) => (
          <div
            key={s.label}
            className={`rounded-lg border p-4 ${LABEL_STYLES[s.label]} ${
              s.label === plan.recommendedScenarioLabel ? "ring-2 ring-indigo" : ""
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink">{s.label}</p>
              {s.label === plan.recommendedScenarioLabel && (
                <span className="rounded-full bg-indigo px-2 py-0.5 text-[10px] font-medium text-paper">
                  Recommended
                </span>
              )}
            </div>
            <p className="text-lg font-semibold text-ink">¥{s.estimatedPriceJpy.toLocaleString()}</p>
            <p className="text-xs text-slate-muted">
              {s.carrier.replace(/_/g, " ")} ({s.serviceLevel}) · {s.estimatedDaysMin}–{s.estimatedDaysMax} days
            </p>
            <p className="mt-2 text-xs text-slate-muted">
              {s.boxGroups.length} box{s.boxGroups.length === 1 ? "" : "es"}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-muted">
        Estimates to help you decide — the confirmed price is calculated once your consolidation is actually
        packed and a shipping method is selected at checkout.
      </p>
    </div>
  );
}
