"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createClaim } from "./actions";
import type { ClaimType } from "./actions";

const CLAIM_TYPES: { value: ClaimType; label: string }[] = [
  { value: "INCORRECT_ITEM", label: "Incorrect item" },
  { value: "DAMAGED_PRODUCT", label: "Damaged product" },
  { value: "MISSING_ACCESSORY", label: "Missing accessory" },
  { value: "SELLER_CANCELLATION", label: "Seller cancellation" },
  { value: "MARKETPLACE_DISPUTE", label: "Marketplace dispute" },
  { value: "RETURN_TO_SELLER", label: "Return to the Japanese seller" },
  { value: "INTERNATIONAL_SHIPPING_CLAIM", label: "International shipping claim" },
  { value: "LOST_PACKAGE", label: "Lost package" },
  { value: "CUSTOMS_DOCUMENTATION_PROBLEM", label: "Customs/documentation problem" },
];

export function NewClaimForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [claimType, setClaimType] = useState<ClaimType>("DAMAGED_PRODUCT");
  const [description, setDescription] = useState("");
  const [requestedResolution, setRequestedResolution] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError("Describe what happened");
      return;
    }

    startTransition(async () => {
      const result = await createClaim({
        claimType,
        description,
        requestedResolution: requestedResolution || undefined,
      });

      if (result.error || !result.data) {
        setError(result.error ?? "Failed to submit");
        return;
      }

      router.push(`/customer/claims/${result.data.id}`);
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6"
    >
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          What happened?
        </label>
        <select
          value={claimType}
          onChange={(e) => setClaimType(e.target.value as ClaimType)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {CLAIM_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Describe the problem
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          required
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          What would you like us to do? <span className="normal-case text-slate-muted/70">(optional)</span>
        </label>
        <input
          type="text"
          value={requestedResolution}
          onChange={(e) => setRequestedResolution(e.target.value)}
          placeholder="Refund, replacement, store credit..."
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <p className="text-xs text-slate-muted">
        You&apos;ll be able to upload photos or other evidence on the next screen.
      </p>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Submitting..." : "Submit claim"}
      </button>
    </form>
  );
}
