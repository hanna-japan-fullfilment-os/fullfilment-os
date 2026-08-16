"use client";

import { useState, useTransition } from "react";
import { getShipmentScenariosAction } from "../consolidation-actions";
import type { ShipmentScenarios } from "@/lib/services/shipment-scenario-builder";

export function ShipmentScenarioPanel({ packageIds }: { packageIds: string[] }) {
  const [isPending, startTransition] = useTransition();
  const [scenarios, setScenarios] = useState<ShipmentScenarios | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleBuild() {
    setError(null);
    startTransition(async () => {
      const result = await getShipmentScenariosAction(packageIds);
      if (result.error) {
        setError(result.error);
        return;
      }
      setScenarios(result);
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Shipment scenarios
        </h3>
        <button
          type="button"
          onClick={handleBuild}
          disabled={isPending}
          className="rounded-md border border-indigo px-3 py-1.5 text-xs font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isPending ? "Building..." : "Show shipment scenarios"}
        </button>
      </div>

      {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {scenarios && (
        <div className="space-y-3">
          {scenarios.scenarioA && (
            <div className="rounded-md border border-sand-border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink">
                Scenario A — One consolidated box
              </p>
              <p className="mt-1 text-xs text-slate-muted">{scenarios.scenarioA.explanation}</p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {scenarios.scenarioA.box.priceJpy !== null ? `¥${scenarios.scenarioA.box.priceJpy.toLocaleString()}` : "—"}
                {scenarios.scenarioA.box.boxName && ` · ${scenarios.scenarioA.box.boxName} box`}
              </p>
            </div>
          )}

          {scenarios.scenarioB ? (
            <div className="rounded-md border border-sand-border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink">
                Scenario B — Two optimized boxes
              </p>
              <p className="mt-1 text-xs text-slate-muted">{scenarios.scenarioB.explanation}</p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {scenarios.scenarioB.totalPriceJpy !== null ? `¥${scenarios.scenarioB.totalPriceJpy.toLocaleString()}` : "—"}
                {" · 2 tracking numbers"}
              </p>
            </div>
          ) : (
            <p className="rounded-md bg-paper px-3 py-2 text-xs text-slate-muted">
              Scenario B doesn&apos;t apply — this selection doesn&apos;t mix fragile and non-fragile items.
            </p>
          )}

          {scenarios.scenarioC ? (
            <div className="rounded-md border border-sand-border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink">
                Scenario C — Send urgent products now
              </p>
              <p className="mt-1 text-xs text-slate-muted">{scenarios.scenarioC.explanation}</p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {scenarios.scenarioC.urgentBox.priceJpy !== null ? `¥${scenarios.scenarioC.urgentBox.priceJpy.toLocaleString()}` : "—"}
              </p>
            </div>
          ) : (
            <p className="rounded-md bg-paper px-3 py-2 text-xs text-slate-muted">
              Scenario C doesn&apos;t apply — mark an item &quot;hold for future shipment&quot; on its handling
              instructions page to unlock this option.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
