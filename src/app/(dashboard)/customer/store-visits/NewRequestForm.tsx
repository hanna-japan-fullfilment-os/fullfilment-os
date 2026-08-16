"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createStoreVisitRequestAction } from "./actions";

export function NewRequestForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!description.trim()) {
      setError("Describe the product or store");
      return;
    }
    startTransition(async () => {
      const result = await createStoreVisitRequestAction(description);
      if (result.error || !result.id) {
        setError(result.error ?? "Failed to create request");
        return;
      }
      router.push(`/customer/store-visits/${result.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 rounded-lg border border-sand-border bg-white/60 p-4">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Product or store — e.g. a specific item at a shop in Akihabara"
        className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Submitting..." : "Submit"}
      </button>
    </form>
  );
}
