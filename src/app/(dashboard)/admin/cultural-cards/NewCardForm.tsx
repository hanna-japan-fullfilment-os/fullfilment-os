"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCardAction } from "./actions";
import type { CulturalCardCategory } from "@/lib/services/cultural-cards";

const CATEGORIES: CulturalCardCategory[] = [
  "OMAMORI_MEANINGS", "REGIONAL_SPECIALTIES", "SEASONAL_PACKAGING", "LIMITED_EDITION_COLLABORATIONS",
  "TRADITIONAL_MATERIALS", "PRODUCT_USAGE_CONVENTIONS", "JAPANESE_SIZING", "COLLECTOR_TERMINOLOGY", "GIFT_ETIQUETTE",
];

export function NewCardForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState<CulturalCardCategory>("OMAMORI_MEANINGS");
  const [title, setTitle] = useState("");
  const [explanationPt, setExplanationPt] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !explanationPt.trim()) {
      setError("Title and Portuguese explanation are required");
      return;
    }

    startTransition(async () => {
      const result = await createCardAction({ category, title, explanationPt });
      if (result.error) {
        setError(result.error);
        return;
      }
      setTitle("");
      setExplanationPt("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as CulturalCardCategory)}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c.replace(/_/g, " ")}
          </option>
        ))}
      </select>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <textarea
        value={explanationPt}
        onChange={(e) => setExplanationPt(e.target.value)}
        placeholder="Explanation (Portuguese)"
        rows={3}
        className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Add card"}
      </button>
    </form>
  );
}
