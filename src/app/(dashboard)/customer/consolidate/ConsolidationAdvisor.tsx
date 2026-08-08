"use client";

import { useState, useTransition } from "react";
import { getConsolidationAdviceForCurrentUser } from "../consolidation-actions";

export function ConsolidationAdvisor() {
  const [isPending, startTransition] = useTransition();
  const [advice, setAdvice] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);

  function handleAsk() {
    setAsked(true);
    startTransition(async () => {
      const result = await getConsolidationAdviceForCurrentUser();
      setAdvice(result.advice);
      setNote(result.error ?? null);
    });
  }

  return (
    <div className="rounded-lg border border-dashed border-indigo/40 bg-indigo/5 p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo">AI suggestion (optional)</p>
        {!asked && (
          <button
            type="button"
            onClick={handleAsk}
            disabled={isPending}
            className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
          >
            {isPending ? "Thinking..." : "Should I wait or ship now?"}
          </button>
        )}
      </div>

      {asked && (
        <div className="mt-2">
          {isPending ? (
            <p className="text-sm text-slate-muted">Thinking...</p>
          ) : advice ? (
            <p className="text-sm text-ink">{advice}</p>
          ) : (
            <p className="text-sm text-slate-muted">{note ?? "No suggestion available right now."}</p>
          )}
          <p className="mt-2 text-xs text-slate-muted">
            This is a suggestion, not a decision — it never changes anything automatically. You&apos;re always the
            one who decides when to ship.
          </p>
        </div>
      )}
    </div>
  );
}
