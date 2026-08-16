"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSubscriptionAction } from "./actions";

interface OwnedProduct {
  id: string;
  name: string;
  lastPurchaseDate: string;
}

export function NewSubscriptionForm({ ownedProducts }: { ownedProducts: OwnedProduct[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [productId, setProductId] = useState("");
  const [estimatedDurationDays, setEstimatedDurationDays] = useState("60");
  const [autoReplenishEnabled, setAutoReplenishEnabled] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const product = ownedProducts.find((p) => p.id === productId);
    if (!product) {
      setError("Pick a product you've received before");
      return;
    }

    startTransition(async () => {
      const result = await createSubscriptionAction({
        productId,
        estimatedDurationDays: Number(estimatedDurationDays),
        lastPurchaseDate: product.lastPurchaseDate,
        autoReplenishEnabled,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setProductId("");
      router.refresh();
    });
  }

  if (ownedProducts.length === 0) {
    return (
      <p className="text-sm text-slate-muted">
        Subscriptions can be set up once you&apos;ve received at least one linked product from Hanna.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <select
        value={productId}
        onChange={(e) => setProductId(e.target.value)}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      >
        <option value="">Which product do you want to track?</option>
        {ownedProducts.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          How long does one typically last you? (days)
        </label>
        <input
          type="number"
          min="1"
          value={estimatedDurationDays}
          onChange={(e) => setEstimatedDurationDays(e.target.value)}
          className="mt-1 w-32 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={autoReplenishEnabled}
          onChange={(e) => setAutoReplenishEnabled(e.target.checked)}
          className="h-4 w-4 accent-indigo"
        />
        Automatically start a reorder request when it&apos;s about to run out
      </label>
      {autoReplenishEnabled && (
        <p className="text-xs text-slate-muted">
          You&apos;ll still need to complete payment yourself once it&apos;s quoted — Hanna never charges your card
          without you completing checkout.
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Track this subscription"}
      </button>
    </form>
  );
}
