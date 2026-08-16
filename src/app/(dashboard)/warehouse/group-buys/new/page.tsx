"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PageHeader } from "@/components/PageHeader";
import { createCampaignAction } from "../actions";

export default function NewCampaignPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [minParticipants, setMinParticipants] = useState("");
  const [maxParticipants, setMaxParticipants] = useState("");
  const [deadline, setDeadline] = useState("");
  const [estimatedPriceBrl, setEstimatedPriceBrl] = useState("");
  const [refundConditions, setRefundConditions] = useState(
    "Full refund to your Hanna Wallet if the minimum participant count is not reached by the deadline."
  );
  const [shippingMin, setShippingMin] = useState("");
  const [shippingMax, setShippingMax] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title || !minParticipants || !deadline || !estimatedPriceBrl || !refundConditions) {
      setError("Title, minimum participants, deadline, price, and refund conditions are required");
      return;
    }

    startTransition(async () => {
      const result = await createCampaignAction({
        title,
        description: description || undefined,
        minParticipants: Number(minParticipants),
        maxParticipants: maxParticipants ? Number(maxParticipants) : undefined,
        deadline,
        estimatedPriceBrl: Number(estimatedPriceBrl),
        refundConditions,
        shippingEstimateDaysMin: shippingMin ? Number(shippingMin) : undefined,
        shippingEstimateDaysMax: shippingMax ? Number(shippingMax) : undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/warehouse/group-buys");
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Warehouse" title="New group buy campaign" />
      <form onSubmit={handleSubmit} className="max-w-xl space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          rows={2}
          className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <div className="grid grid-cols-2 gap-4">
          <input
            type="number"
            min="1"
            value={minParticipants}
            onChange={(e) => setMinParticipants(e.target.value)}
            placeholder="Minimum participants"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="number"
            min="1"
            value={maxParticipants}
            onChange={(e) => setMaxParticipants(e.target.value)}
            placeholder="Maximum participants (optional)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={estimatedPriceBrl}
            onChange={(e) => setEstimatedPriceBrl(e.target.value)}
            placeholder="Price per unit (R$)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="number"
            min="0"
            value={shippingMin}
            onChange={(e) => setShippingMin(e.target.value)}
            placeholder="Shipping days (min)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="number"
            min="0"
            value={shippingMax}
            onChange={(e) => setShippingMax(e.target.value)}
            placeholder="Shipping days (max)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <textarea
          value={refundConditions}
          onChange={(e) => setRefundConditions(e.target.value)}
          rows={2}
          className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Creating..." : "Create campaign"}
        </button>
      </form>
    </div>
  );
}
