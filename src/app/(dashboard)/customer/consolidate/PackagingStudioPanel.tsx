"use client";

import { useState, useTransition } from "react";
import { getPackagingPolicyComparisonAction } from "../consolidation-actions";
import type { PackagingPolicyOption } from "@/lib/services/packaging-studio";

const RISK_COLORS: Record<string, string> = {
  LOW: "text-sage",
  MEDIUM: "text-indigo",
  HIGH: "text-vermilion",
};

export function PackagingStudioPanel({ packageIds, carrier }: { packageIds: string[]; carrier: string }) {
  const [isPending, startTransition] = useTransition();
  const [options, setOptions] = useState<PackagingPolicyOption[] | null>(null);
  const [selectedPolicy, setSelectedPolicy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleCompare() {
    setError(null);
    startTransition(async () => {
      const result = await getPackagingPolicyComparisonAction(packageIds, carrier);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOptions(result.options);
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Packaging studio
        </h3>
        <button
          type="button"
          onClick={handleCompare}
          disabled={isPending}
          className="rounded-md border border-indigo px-3 py-1.5 text-xs font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isPending ? "Comparing..." : "Compare packaging policies"}
        </button>
      </div>

      {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {options && options.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {options.map((opt) => (
            <button
              key={opt.policy}
              type="button"
              onClick={() => setSelectedPolicy(opt.policy)}
              className={`rounded-lg border p-3 text-left transition ${
                selectedPolicy === opt.policy ? "border-indigo ring-2 ring-indigo" : "border-sand-border hover:border-indigo/50"
              }`}
            >
              <p className="text-xs font-semibold text-ink">{opt.label}</p>
              <ul className="mt-1 space-y-0.5">
                {opt.bullets.map((b, i) => (
                  <li key={i} className="text-[11px] text-slate-muted">
                    • {b}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm font-semibold text-ink">
                {opt.estimatedPriceJpy !== null ? `¥${opt.estimatedPriceJpy.toLocaleString()}` : "—"}
              </p>
              {opt.fitsBoxName && <p className="text-[11px] text-slate-muted">{opt.fitsBoxName} box</p>}
              <p className={`mt-1 text-[11px] font-medium ${RISK_COLORS[opt.riskLevel]}`}>
                {opt.riskLevel} risk
              </p>
              {opt.needsManualReview && (
                <p className="mt-1 text-[11px] text-vermilion">Needs staff review for box fit</p>
              )}
            </button>
          ))}
        </div>
      )}

      {selectedPolicy && (
        <p className="mt-3 text-xs text-slate-muted">
          {options?.find((o) => o.policy === selectedPolicy)?.riskNote}
        </p>
      )}
    </div>
  );
}
