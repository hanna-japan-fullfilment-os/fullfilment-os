"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGiftRequestAction } from "./actions";

export function NewGiftForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [recipientName, setRecipientName] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budgetBrl, setBudgetBrl] = useState("");
  const [interests, setInterests] = useState("");
  const [preferredStyle, setPreferredStyle] = useState("");
  const [giftWrapping, setGiftWrapping] = useState(true);
  const [storyCardRequested, setStoryCardRequested] = useState(true);
  const [giftReceipt, setGiftReceipt] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!recipientName.trim()) {
      setError("Who is this gift for?");
      return;
    }

    startTransition(async () => {
      const result = await createGiftRequestAction({
        recipientName,
        occasion: occasion || undefined,
        budgetBrl: budgetBrl ? Number(budgetBrl) : undefined,
        interests: interests || undefined,
        preferredStyle: preferredStyle || undefined,
        giftWrapping,
        storyCardRequested,
        giftReceipt,
      });
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create gift request");
        return;
      }
      router.push(`/customer/gifts/${result.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          value={recipientName}
          onChange={(e) => setRecipientName(e.target.value)}
          placeholder="Recipient's name"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="text"
          value={occasion}
          onChange={(e) => setOccasion(e.target.value)}
          placeholder="Occasion (birthday, wedding...)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          value={budgetBrl}
          onChange={(e) => setBudgetBrl(e.target.value)}
          placeholder="Budget (R$)"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="text"
          value={preferredStyle}
          onChange={(e) => setPreferredStyle(e.target.value)}
          placeholder="Preferred style"
          className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <textarea
        value={interests}
        onChange={(e) => setInterests(e.target.value)}
        placeholder="Their interests"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={giftWrapping} onChange={(e) => setGiftWrapping(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Japanese gift wrapping
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={storyCardRequested} onChange={(e) => setStoryCardRequested(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Product-story card (Portuguese)
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={giftReceipt} onChange={(e) => setGiftReceipt(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Gift receipt (hide price)
        </label>
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Creating..." : "Start planning this gift"}
      </button>
    </form>
  );
}
