"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveMemoryAction } from "./actions";
import type { CustomerServiceMemory } from "@/lib/services/customer-service-memory";

function TriStateCheckbox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | null;
  onChange: (v: boolean | null) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-ink">{label}</span>
      <select
        value={value === null ? "unset" : value ? "yes" : "no"}
        onChange={(e) => onChange(e.target.value === "unset" ? null : e.target.value === "yes")}
        className="rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      >
        <option value="unset">No preference</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </div>
  );
}

export function PreferencesForm({ memory }: { memory: CustomerServiceMemory | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [wantsOriginalPackaging, setWantsOriginalPackaging] = useState<boolean | null>(memory?.wants_original_packaging ?? null);
  const [acceptsMinorCosmeticDamage, setAcceptsMinorCosmeticDamage] = useState<boolean | null>(memory?.accepts_minor_cosmetic_damage ?? null);
  const [collectsSealedItems, setCollectsSealedItems] = useState<boolean | null>(memory?.collects_sealed_items ?? null);
  const [keepInvoicesAndDocumentation, setKeepInvoicesAndDocumentation] = useState<boolean | null>(memory?.keep_invoices_and_documentation ?? null);
  const [preferredCarrier, setPreferredCarrier] = useState(memory?.preferred_carrier ?? "");
  const [carrierPriceThresholdBrl, setCarrierPriceThresholdBrl] = useState(memory?.carrier_price_threshold_brl?.toString() ?? "");
  const [notes, setNotes] = useState(memory?.notes ?? "");

  function handleSave() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await saveMemoryAction({
        wantsOriginalPackaging,
        acceptsMinorCosmeticDamage,
        collectsSealedItems,
        keepInvoicesAndDocumentation,
        preferredCarrier: preferredCarrier || null,
        carrierPriceThresholdBrl: carrierPriceThresholdBrl ? Number(carrierPriceThresholdBrl) : null,
        notes: notes || null,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {saved && <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">Saved.</p>}

      <div>
        <TriStateCheckbox label="Always use original packaging" value={wantsOriginalPackaging} onChange={setWantsOriginalPackaging} />
        <TriStateCheckbox label="Accepts small cosmetic-box damage" value={acceptsMinorCosmeticDamage} onChange={setAcceptsMinorCosmeticDamage} />
        <TriStateCheckbox label="Collects sealed items — don't open" value={collectsSealedItems} onChange={setCollectsSealedItems} />
        <TriStateCheckbox label="Keep invoices and documentation" value={keepInvoicesAndDocumentation} onChange={setKeepInvoicesAndDocumentation} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Preferred carrier</label>
          <input
            type="text"
            value={preferredCarrier}
            onChange={(e) => setPreferredCarrier(e.target.value)}
            placeholder="e.g. DHL"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">...when the price difference is under (R$)</label>
          <input
            type="number"
            value={carrierPriceThresholdBrl}
            onChange={(e) => setCarrierPriceThresholdBrl(e.target.value)}
            placeholder="e.g. 80"
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Anything else we should remember</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save preferences"}
      </button>
    </div>
  );
}
