"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createReleaseAction } from "./actions";

export function NewReleaseForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [launchAt, setLaunchAt] = useState("");
  const [entryDeadline, setEntryDeadline] = useState("");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!productName || !launchAt || !entryDeadline || !quantity || !price) {
      setError("All fields are required");
      return;
    }
    startTransition(async () => {
      const result = await createReleaseAction({
        productName,
        launchAt: new Date(launchAt).toISOString(),
        entryDeadline: new Date(entryDeadline).toISOString(),
        quantityAvailable: Number(quantity),
        priceJpy: Number(price),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setProductName("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={productName}
        onChange={(e) => setProductName(e.target.value)}
        placeholder="Product name"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input
          type="datetime-local"
          value={entryDeadline}
          onChange={(e) => setEntryDeadline(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="datetime-local"
          value={launchAt}
          onChange={(e) => setLaunchAt(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Quantity"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price (¥)"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Create release"}
      </button>
    </form>
  );
}
