"use client";

import type { ConsolidationRecommendations } from "@/lib/services/smart-consolidation";
import { PackagingStudioPanel } from "./PackagingStudioPanel";
import { ShipmentScenarioPanel } from "./ShipmentScenarioPanel";

const LABEL_STYLES: Record<string, string> = {
  CHEAPEST: "border-sage/40 bg-sage/5",
  SAFEST: "border-indigo/40 bg-indigo/5",
  FASTEST: "border-vermilion/40 bg-vermilion/5",
};

const LABEL_TITLES: Record<string, string> = {
  CHEAPEST: "Cheapest",
  SAFEST: "Safest",
  FASTEST: "Fastest",
};

export function RecommendationsPanel({
  recommendations,
  packageIds,
}: {
  recommendations: ConsolidationRecommendations;
  packageIds: string[];
}) {
  const { scenarios, separateShippingEstimateJpy, bestSavingsJpy, delayAdvisory } = recommendations;

  if (scenarios.length === 0) {
    return (
      <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
        Couldn&apos;t compute recommendations for this selection — no matching shipping rate found for the
        estimated weight.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {separateShippingEstimateJpy !== null && bestSavingsJpy !== null && (
        <div className="rounded-md border border-sage/40 bg-sage/5 p-4">
          <p className="text-sm text-ink">
            Shipping these separately would cost an estimated{" "}
            <span className="font-semibold">¥{separateShippingEstimateJpy.toLocaleString()}</span>.
          </p>
          <p className="mt-1 text-sm font-semibold text-sage">
            Consolidating saves an estimated ¥{bestSavingsJpy.toLocaleString()}.
          </p>
        </div>
      )}

      {delayAdvisory && (
        <p className="rounded-md bg-indigo/5 px-3 py-2 text-xs text-indigo">{delayAdvisory}</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {scenarios.map((s) => (
          <div key={s.label} className={`rounded-lg border p-4 ${LABEL_STYLES[s.label]}`}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink">{LABEL_TITLES[s.label]}</p>
            <p className="text-lg font-semibold text-ink">¥{s.estimatedPriceJpy.toLocaleString()}</p>
            <p className="text-xs text-slate-muted">
              {s.carrier.replace(/_/g, " ")} ({s.serviceLevel}) · {s.estimatedDaysMin}–{s.estimatedDaysMax} days
            </p>
            <p className="mt-2 text-xs text-slate-muted">
              {s.boxGroups.length} box{s.boxGroups.length === 1 ? "" : "es"}
              {s.needsManualReview && " · needs staff review for box fit"}
            </p>
            {s.insuranceRecommendedJpy && (
              <p className="mt-1 text-xs text-slate-muted">
                Suggested insurance: ¥{s.insuranceRecommendedJpy.toLocaleString()}
              </p>
            )}
            {s.signatureRecommended && (
              <p className="mt-1 text-xs text-slate-muted">Signature on delivery recommended</p>
            )}
            {s.packagingRecommendations.length > 0 && (
              <ul className="mt-2 space-y-1 border-t border-sand-border pt-2 text-xs text-slate-muted">
                {s.packagingRecommendations.map((r, i) => (
                  <li key={i}>• {r.reason}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-muted">
        These are estimates to help you decide — the confirmed price is calculated once your consolidation is
        actually packed and a shipping method is selected at checkout.
      </p>

      <PackagingStudioPanel
        packageIds={packageIds}
        carrier={(scenarios.find((s) => s.label === "CHEAPEST") ?? scenarios[0]).carrier}
      />

      <ShipmentScenarioPanel packageIds={packageIds} />
    </div>
  );
}
