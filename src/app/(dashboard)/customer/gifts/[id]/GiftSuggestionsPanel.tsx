"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getGiftSuggestionsAction, selectGiftSuggestionAction } from "../actions";
import type { ConciergeSuggestion } from "@/lib/concierge";

export function GiftSuggestionsPanel({ giftId }: { giftId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reply, setReply] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<ConciergeSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);

  function handleFind() {
    setError(null);
    startTransition(async () => {
      const result = await getGiftSuggestionsAction(giftId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setReply(result.reply);
      setSuggestions(result.suggestions);
    });
  }

  function handleSelect(suggestion: ConciergeSuggestion) {
    startTransition(async () => {
      const result = await selectGiftSuggestionAction(giftId, suggestion);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Find gift ideas
        </h2>
        <button
          type="button"
          onClick={handleFind}
          disabled={isPending}
          className="rounded-md border border-indigo px-3 py-1.5 text-xs font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isPending ? "Searching..." : "Find ideas"}
        </button>
      </div>

      {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {reply && <p className="mb-3 text-sm text-ink">{reply}</p>}

      {suggestions.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {suggestions.map((s, i) => (
            <div key={i} className="rounded-md border border-sand-border p-3">
              <p className="text-xs font-medium text-ink">{s.productName}</p>
              {s.estimatedFinalCostBrlLow !== null && s.estimatedFinalCostBrlHigh !== null && (
                <p className="text-xs text-sage">
                  R${s.estimatedFinalCostBrlLow.toFixed(0)}–{s.estimatedFinalCostBrlHigh.toFixed(0)}
                </p>
              )}
              {s.notes && <p className="mt-1 text-[11px] text-slate-muted">{s.notes}</p>}
              <button
                type="button"
                onClick={() => handleSelect(s)}
                disabled={isPending}
                className="mt-2 rounded-md bg-indigo px-3 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
              >
                Choose this
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
