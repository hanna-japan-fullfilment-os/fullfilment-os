"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createLandedCostRule, updateLandedCostRule, type LandedCostRuleInput } from "./actions";
import type { LandedCostRule } from "@/lib/services/landed-cost-rules";

export function LandedCostRuleForm({ rule }: { rule?: LandedCostRule }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [ruleVersion, setRuleVersion] = useState(rule?.rule_version ?? "");
  const [effectiveDate, setEffectiveDate] = useState(rule?.effective_date ?? "");
  const [destinationState, setDestinationState] = useState(rule?.destination_state ?? "");
  const [importTaxPercent, setImportTaxPercent] = useState(rule?.import_tax_percent?.toString() ?? "");
  const [icmsPercent, setIcmsPercent] = useState(rule?.icms_percent?.toString() ?? "");
  const [deMinimisThresholdUsd, setDeMinimisThresholdUsd] = useState(
    rule?.de_minimis_threshold_usd?.toString() ?? ""
  );
  const [sourceDescription, setSourceDescription] = useState(rule?.source_description ?? "");
  const [sourceUrl, setSourceUrl] = useState(rule?.source_url ?? "");
  const [carrierType, setCarrierType] = useState(rule?.carrier_type ?? "");
  const [currencyRateBasis, setCurrencyRateBasis] = useState(rule?.currency_rate_basis ?? "");
  const [customsValueBasis, setCustomsValueBasis] = useState(rule?.customs_value_basis ?? "");
  const [needsVerification, setNeedsVerification] = useState(rule?.needs_verification ?? true);
  const [active, setActive] = useState(rule?.active ?? true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!ruleVersion || !effectiveDate || !importTaxPercent || !icmsPercent) {
      setError("Version, effective date, import tax %, and ICMS % are all required");
      return;
    }

    const input: LandedCostRuleInput = {
      ruleVersion,
      effectiveDate,
      destinationState: destinationState || undefined,
      shipmentType: "PERSONAL",
      importTaxPercent: Number(importTaxPercent),
      icmsPercent: Number(icmsPercent),
      deMinimisThresholdUsd: deMinimisThresholdUsd ? Number(deMinimisThresholdUsd) : undefined,
      sourceDescription: sourceDescription || undefined,
      sourceUrl: sourceUrl || undefined,
      needsVerification,
      carrierType: carrierType || undefined,
      currencyRateBasis: currencyRateBasis || undefined,
      customsValueBasis: customsValueBasis || undefined,
      active,
    };

    startTransition(async () => {
      const result = rule ? await updateLandedCostRule(rule.id, input) : await createLandedCostRule(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/admin/landed-cost-rules");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Rule version
          </label>
          <input
            type="text"
            value={ruleVersion}
            onChange={(e) => setRuleVersion(e.target.value)}
            placeholder="2026-08"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Effective date
          </label>
          <input
            type="date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Destination state <span className="normal-case text-slate-muted/70">(blank = all states)</span>
          </label>
          <input
            type="text"
            value={destinationState}
            onChange={(e) => setDestinationState(e.target.value)}
            placeholder="SP"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            De minimis threshold (US$)
          </label>
          <input
            type="number"
            min="0"
            value={deMinimisThresholdUsd}
            onChange={(e) => setDeMinimisThresholdUsd(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Import tax (II) %
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={importTaxPercent}
            onChange={(e) => setImportTaxPercent(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">ICMS %</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={icmsPercent}
            onChange={(e) => setIcmsPercent(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Source description
        </label>
        <textarea
          value={sourceDescription}
          onChange={(e) => setSourceDescription(e.target.value)}
          rows={2}
          placeholder="Where these figures came from, and when they were last checked against official guidance"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Source URL</label>
        <input
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://www.gov.br/receitafederal/..."
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Carrier type (optional — leave blank to apply to all carriers)
        </label>
        <input
          type="text"
          value={carrierType}
          onChange={(e) => setCarrierType(e.target.value)}
          placeholder="e.g. DHL, FEDEX, JAPAN_POST_EMS"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Currency rate basis</label>
        <input
          type="text"
          value={currencyRateBasis}
          onChange={(e) => setCurrencyRateBasis(e.target.value)}
          placeholder="e.g. PTAX average, Brazilian Central Bank"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Customs value basis</label>
        <input
          type="text"
          value={customsValueBasis}
          onChange={(e) => setCustomsValueBasis(e.target.value)}
          placeholder="e.g. product value only (FOB), or product + freight + insurance (CIF)"
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 accent-indigo"
          />
          Active
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={needsVerification}
            onChange={(e) => setNeedsVerification(e.target.checked)}
            className="h-4 w-4 accent-vermilion"
          />
          Needs verification against official sources
        </label>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : rule ? "Save changes" : "Create rule"}
      </button>
    </form>
  );
}
