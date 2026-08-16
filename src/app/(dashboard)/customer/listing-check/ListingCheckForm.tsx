"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { analyzeListingAction, createRequestFromListing } from "./actions";
import type { ListingAnalysis } from "@/lib/services/listing-analyzer";

export function ListingCheckForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [listingUrl, setListingUrl] = useState("");
  const [listingText, setListingText] = useState("");
  const [result, setResult] = useState<ListingAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!listingUrl.trim() && !listingText.trim()) {
      setError("Paste a listing link or the listing text");
      return;
    }

    startTransition(async () => {
      const analysis = await analyzeListingAction(listingUrl || undefined, listingText || undefined);
      if (analysis.error && !analysis.translatedSummary) {
        setError(analysis.error);
        return;
      }
      setResult(analysis);
    });
  }

  function handleRequestThis() {
    if (!result?.translatedSummary) return;
    startTransition(async () => {
      const requestResult = await createRequestFromListing(listingUrl || undefined, result.translatedSummary!);
      if (requestResult.error) {
        setError(requestResult.error);
        return;
      }
      router.push("/customer/shopping-requests");
    });
  }

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Listing link
          </label>
          <input
            type="url"
            value={listingUrl}
            onChange={(e) => setListingUrl(e.target.value)}
            placeholder="https://jp.mercari.com/..."
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Or paste the listing text <span className="normal-case text-slate-muted/70">(Japanese is fine)</span>
          </label>
          <textarea
            value={listingText}
            onChange={(e) => setListingText(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Checking..." : "Check this listing"}
        </button>
      </form>

      {result?.translatedSummary && (
        <div className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
          <p className="whitespace-pre-wrap text-sm text-ink">{result.translatedSummary}</p>

          {result.redFlags.length > 0 && (
            <div className="rounded-md bg-vermilion/10 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-vermilion">Watch out for</p>
              {result.redFlags.map((f, i) => (
                <p key={i} className="mt-1 text-xs text-vermilion">
                  • {f}
                </p>
              ))}
            </div>
          )}

          <dl className="grid grid-cols-2 gap-3 text-xs">
            {result.condition && (
              <div>
                <dt className="text-slate-muted">Condition</dt>
                <dd className="text-ink">{result.condition}</dd>
              </div>
            )}
            {result.returnsAccepted !== null && (
              <div>
                <dt className="text-slate-muted">Returns accepted</dt>
                <dd className="text-ink">{result.returnsAccepted ? "Yes" : "No"}</dd>
              </div>
            )}
            {result.domesticShippingJpy !== null && (
              <div>
                <dt className="text-slate-muted">Domestic shipping</dt>
                <dd className="text-ink">¥{result.domesticShippingJpy.toLocaleString()}</dd>
              </div>
            )}
            {result.auctionTimeRemaining && (
              <div>
                <dt className="text-slate-muted">Time remaining</dt>
                <dd className="text-ink">{result.auctionTimeRemaining}</dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            onClick={handleRequestThis}
            disabled={isPending}
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            Request this item
          </button>
        </div>
      )}
    </div>
  );
}
