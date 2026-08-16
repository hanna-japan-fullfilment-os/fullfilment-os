"use client";

import { useState, useTransition } from "react";
import { addToWishlist } from "./actions";

export function WishlistForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [externalName, setExternalName] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [targetPriceJpy, setTargetPriceJpy] = useState("");
  const [notifyOnRestock, setNotifyOnRestock] = useState(false);
  const [notifyOnPriceDrop, setNotifyOnPriceDrop] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!externalName.trim() && !externalUrl.trim()) {
      setError("Add a name or a link");
      return;
    }

    startTransition(async () => {
      const result = await addToWishlist({
        externalName: externalName || undefined,
        externalUrl: externalUrl || undefined,
        targetPriceJpy: targetPriceJpy ? Number(targetPriceJpy) : undefined,
        notifyOnRestock,
        notifyOnPriceDrop,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setExternalName("");
      setExternalUrl("");
      setTargetPriceJpy("");
      setNotifyOnRestock(false);
      setNotifyOnPriceDrop(false);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Item name</label>
          <input
            type="text"
            value={externalName}
            onChange={(e) => setExternalName(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Link <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Target price (¥) <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            type="number"
            min="0"
            value={targetPriceJpy}
            onChange={(e) => setTargetPriceJpy(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={notifyOnRestock} onChange={(e) => setNotifyOnRestock(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Notify when back in stock
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={notifyOnPriceDrop} onChange={(e) => setNotifyOnPriceDrop(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Notify on price drop
        </label>
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Adding..." : "Add to wishlist"}
      </button>
    </form>
  );
}
