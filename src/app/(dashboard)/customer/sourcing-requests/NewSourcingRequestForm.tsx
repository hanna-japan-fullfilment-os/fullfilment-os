"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSourcingRequestAction } from "./actions";

export function NewSourcingRequestForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [description, setDescription] = useState("");
  const [maxPriceBrl, setMaxPriceBrl] = useState("");
  const [conditionRequirement, setConditionRequirement] = useState("");
  const [autoApprovalEnabled, setAutoApprovalEnabled] = useState(false);
  const [autoApprovalBudgetBrl, setAutoApprovalBudgetBrl] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError("Describe what you're looking for");
      return;
    }

    startTransition(async () => {
      const result = await createSourcingRequestAction({
        description,
        maxPriceBrl: maxPriceBrl ? Number(maxPriceBrl) : undefined,
        conditionRequirement: conditionRequirement || undefined,
        autoApprovalEnabled,
        autoApprovalBudgetBrl: autoApprovalEnabled && autoApprovalBudgetBrl ? Number(autoApprovalBudgetBrl) : undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setDescription("");
      setMaxPriceBrl("");
      setConditionRequirement("");
      setAutoApprovalEnabled(false);
      setAutoApprovalBudgetBrl("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder='e.g. "Sealed version of this collectible, mint condition"'
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <div className="grid grid-cols-2 gap-3">
        <input
          type="number"
          min="0"
          step="0.01"
          value={maxPriceBrl}
          onChange={(e) => setMaxPriceBrl(e.target.value)}
          placeholder="Max landed cost (R$, optional)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="text"
          value={conditionRequirement}
          onChange={(e) => setConditionRequirement(e.target.value)}
          placeholder="Condition requirement (optional)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={autoApprovalEnabled}
          onChange={(e) => setAutoApprovalEnabled(e.target.checked)}
          className="h-4 w-4 accent-indigo"
        />
        Enable auto-approval budget
      </label>
      {autoApprovalEnabled && (
        <>
          <input
            type="number"
            min="0"
            step="0.01"
            value={autoApprovalBudgetBrl}
            onChange={(e) => setAutoApprovalBudgetBrl(e.target.value)}
            placeholder="Auto-approval budget (R$)"
            className="w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <p className="text-xs text-slate-muted">
            This budget is recorded for staff to see — Hanna does not automatically purchase anything on your
            behalf. You&apos;ll always be asked to confirm before a purchase is made.
          </p>
        </>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Start sourcing"}
      </button>
    </form>
  );
}
