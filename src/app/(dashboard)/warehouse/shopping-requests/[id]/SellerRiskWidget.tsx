"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { searchSellerAssessments, upsertSellerAssessment, linkAssessmentToRequest } from "./seller-risk-actions";
import type { SellerRiskAssessment, RiskLevel } from "./seller-risk-actions";

const RISK_COLORS: Record<RiskLevel, string> = {
  LOW: "text-sage",
  MEDIUM: "text-indigo",
  HIGH: "text-vermilion",
};

export function SellerRiskWidget({
  requestId,
  linkedAssessment,
}: {
  requestId: string;
  linkedAssessment: SellerRiskAssessment | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SellerRiskAssessment[]>([]);
  const [showNewForm, setShowNewForm] = useState(false);

  const [marketplace, setMarketplace] = useState("Mercari");
  const [sellerIdentifier, setSellerIdentifier] = useState("");
  const [sellerRating, setSellerRating] = useState("");
  const [transactionCount, setTransactionCount] = useState("");
  const [accountAgeEstimate, setAccountAgeEstimate] = useState("");
  const [negativeReviewPatterns, setNegativeReviewPatterns] = useState(false);
  const [suspiciousWording, setSuspiciousWording] = useState(false);
  const [stockPhotoUsage, setStockPhotoUsage] = useState(false);
  const [priceBelowMarket, setPriceBelowMarket] = useState(false);
  const [returnsAvailable, setReturnsAvailable] = useState("");
  const [estimatedCounterfeitRisk, setEstimatedCounterfeitRisk] = useState<RiskLevel>("LOW");
  const [hannaRecommendation, setHannaRecommendation] = useState<RiskLevel>("LOW");
  const [notes, setNotes] = useState("");

  function handleSearch(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    startTransition(async () => {
      const result = await searchSellerAssessments(value);
      setResults(result.data ?? []);
    });
  }

  function handleLink(assessmentId: string) {
    setError(null);
    startTransition(async () => {
      const result = await linkAssessmentToRequest(requestId, assessmentId);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  function handleCreateAndLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!sellerIdentifier) {
      setError("Seller identifier is required");
      return;
    }

    startTransition(async () => {
      const result = await upsertSellerAssessment({
        marketplace,
        sellerIdentifier,
        sellerRating: sellerRating || undefined,
        transactionCount: transactionCount ? Number(transactionCount) : undefined,
        accountAgeEstimate: accountAgeEstimate || undefined,
        negativeReviewPatterns,
        suspiciousWording,
        stockPhotoUsage,
        priceBelowMarket,
        returnsAvailable: returnsAvailable === "" ? undefined : returnsAvailable === "true",
        estimatedCounterfeitRisk,
        hannaRecommendation,
        notes: notes || undefined,
      });

      if (result.error || !result.data) {
        setError(result.error ?? "Failed to save");
        return;
      }

      const linkResult = await linkAssessmentToRequest(requestId, result.data.id);
      if (linkResult.error) {
        setError(linkResult.error);
        return;
      }
      router.refresh();
    });
  }

  if (linkedAssessment) {
    return (
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h3 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Seller risk assessment
        </h3>
        <p className="text-sm text-ink">
          {linkedAssessment.marketplace} · {linkedAssessment.seller_identifier}
        </p>
        <p className={`mt-1 text-sm font-semibold ${RISK_COLORS[linkedAssessment.hanna_recommendation]}`}>
          Hanna recommendation: {linkedAssessment.hanna_recommendation}
        </p>
        {linkedAssessment.seller_rating && (
          <p className="mt-1 text-xs text-slate-muted">Rating: {linkedAssessment.seller_rating}</p>
        )}
        {linkedAssessment.notes && <p className="mt-2 text-xs text-slate-muted">{linkedAssessment.notes}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      <h3 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Seller risk assessment
      </h3>
      {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {!showNewForm && (
        <>
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search previously-assessed sellers..."
            className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          {results.length > 0 && (
            <div className="mt-2 space-y-1">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleLink(r.id)}
                  disabled={isPending}
                  className="flex w-full items-center justify-between rounded-md border border-sand-border px-3 py-2 text-left text-sm hover:bg-paper disabled:opacity-50"
                >
                  <span className="text-ink">
                    {r.marketplace} · {r.seller_identifier}
                  </span>
                  <span className={`text-xs font-medium ${RISK_COLORS[r.hanna_recommendation]}`}>
                    {r.hanna_recommendation}
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="mt-3 text-xs font-medium text-indigo hover:underline"
          >
            + Research a new seller
          </button>
        </>
      )}

      {showNewForm && (
        <form onSubmit={handleCreateAndLink} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={marketplace}
              onChange={(e) => setMarketplace(e.target.value)}
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option>Mercari</option>
              <option>Yahoo Auctions</option>
              <option>Rakuma</option>
              <option>Other</option>
            </select>
            <input
              type="text"
              value={sellerIdentifier}
              onChange={(e) => setSellerIdentifier(e.target.value)}
              placeholder="Seller/store name or URL"
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <input
              type="text"
              value={sellerRating}
              onChange={(e) => setSellerRating(e.target.value)}
              placeholder="Rating (e.g. 4.8, 320 reviews)"
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <input
              type="number"
              value={transactionCount}
              onChange={(e) => setTransactionCount(e.target.value)}
              placeholder="Transaction count"
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <input
              type="text"
              value={accountAgeEstimate}
              onChange={(e) => setAccountAgeEstimate(e.target.value)}
              placeholder="Account age (e.g. 2+ years)"
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <select
              value={returnsAvailable}
              onChange={(e) => setReturnsAvailable(e.target.value)}
              className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option value="">Returns: unknown</option>
              <option value="true">Returns accepted</option>
              <option value="false">No returns</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={negativeReviewPatterns} onChange={(e) => setNegativeReviewPatterns(e.target.checked)} className="h-4 w-4 accent-vermilion" />
              Negative review patterns
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={suspiciousWording} onChange={(e) => setSuspiciousWording(e.target.checked)} className="h-4 w-4 accent-vermilion" />
              Suspicious wording
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={stockPhotoUsage} onChange={(e) => setStockPhotoUsage(e.target.checked)} className="h-4 w-4 accent-vermilion" />
              Stock photo usage
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={priceBelowMarket} onChange={(e) => setPriceBelowMarket(e.target.checked)} className="h-4 w-4 accent-vermilion" />
              Price unusually below market
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Estimated counterfeit risk
              </label>
              <select
                value={estimatedCounterfeitRisk}
                onChange={(e) => setEstimatedCounterfeitRisk(e.target.value as RiskLevel)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Hanna recommendation
              </label>
              <select
                value={hannaRecommendation}
                onChange={(e) => setHannaRecommendation(e.target.value as RiskLevel)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Summary for the customer, e.g. 'The seller is well rated, but the listing does not confirm whether the product powers on.'"
            className="w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
            >
              {isPending ? "Saving..." : "Save & link"}
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
