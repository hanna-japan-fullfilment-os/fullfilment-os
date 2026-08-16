"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPurchaseOrderAction } from "../actions";

export function PurchaseOrderForm({ businessAccountId }: { businessAccountId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [costCenter, setCostCenter] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!description.trim() || !unitPrice) {
      setError("Description and unit price are required");
      return;
    }
    startTransition(async () => {
      const result = await createPurchaseOrderAction(businessAccountId, costCenter || undefined, [
        { description, quantity: Number(quantity), estimatedUnitPriceBrl: Number(unitPrice) },
      ]);
      if (result.error) {
        setError(result.error);
        return;
      }
      setDescription("");
      setUnitPrice("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Item description"
          className="col-span-2 rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          value={unitPrice}
          onChange={(e) => setUnitPrice(e.target.value)}
          placeholder="Unit price (R$)"
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <input
        type="text"
        value={costCenter}
        onChange={(e) => setCostCenter(e.target.value)}
        placeholder="Cost center (optional)"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Submitting..." : "Create & submit purchase order"}
      </button>
    </form>
  );
}
