"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { identifyImageAction, createRequestFromIdentification } from "./actions";
import type { IdentificationResult } from "@/lib/image-identification";

const CONFIDENCE_STYLES: Record<string, string> = {
  HIGH: "border-sage/40 bg-sage/5 text-sage",
  MEDIUM: "border-indigo/40 bg-indigo/5 text-indigo",
  LOW: "border-vermilion/40 bg-vermilion/5 text-vermilion",
};

export function IdentifyForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<
    (IdentificationResult & { id?: string; landedCostBrlLow: number | null; landedCostBrlHigh: number | null }) | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setResult(null);
    setError(null);

    const formData = new FormData();
    formData.set("file", file);

    startTransition(async () => {
      const response = await identifyImageAction(formData);
      if (response.error) {
        setError(response.error);
        return;
      }
      setResult(response.result);
    });
  }

  function handleRequestThis() {
    if (!result?.productName) return;
    startTransition(async () => {
      const response = await createRequestFromIdentification(result.productName!, result.japaneseProductName);
      if (response.error) {
        setError(response.error);
        return;
      }
      router.push("/customer/shopping-requests");
    });
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Upload a photo, screenshot, barcode, or label
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          disabled={isPending}
          className="mt-2 text-sm"
        />
        {preview && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={preview} alt="Uploaded" className="mt-3 max-h-64 rounded-md border border-sand-border object-contain" />
        )}
        {isPending && <p className="mt-2 text-sm text-slate-muted">Identifying...</p>}
      </div>

      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {result && (
        <div className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
          <div className={`rounded-md border px-3 py-2 text-xs font-semibold ${CONFIDENCE_STYLES[result.confidenceLevel]}`}>
            Confidence: {result.confidenceLevel} ({result.confidenceLevel === "HIGH" ? "~90%" : result.confidenceLevel === "MEDIUM" ? "~60%" : "~30%"})
            {result.needsHumanReview && " — flagged for human review, not a confirmed identification"}
          </div>

          {(result.confidenceNotes || result.missingInformation) && (
            <div className="space-y-1 text-xs">
              {result.confidenceNotes && (
                <p className="text-slate-muted">
                  <span className="font-medium text-ink">Evidence used:</span> {result.confidenceNotes}
                </p>
              )}
              {result.missingInformation && (
                <p className="text-vermilion">
                  <span className="font-medium">Missing information:</span> {result.missingInformation}
                </p>
              )}
              <p className="text-slate-muted/70">Automated — not yet reviewed by a human.</p>
            </div>
          )}

          {result.summary && <p className="text-sm text-ink">{result.summary}</p>}

          <dl className="grid grid-cols-2 gap-3 text-xs">
            {result.productName && (
              <div>
                <dt className="text-slate-muted">Product</dt>
                <dd className="text-ink">{result.productName}</dd>
              </div>
            )}
            {result.brand && (
              <div>
                <dt className="text-slate-muted">Brand</dt>
                <dd className="text-ink">{result.brand}</dd>
              </div>
            )}
            {result.model && (
              <div>
                <dt className="text-slate-muted">Model</dt>
                <dd className="text-ink">{result.model}</dd>
              </div>
            )}
            {result.sizeOrShade && (
              <div>
                <dt className="text-slate-muted">Size/shade</dt>
                <dd className="text-ink">{result.sizeOrShade}</dd>
              </div>
            )}
            {result.japaneseProductName && (
              <div className="col-span-2">
                <dt className="text-slate-muted">Japanese product name</dt>
                <dd className="text-ink">{result.japaneseProductName}</dd>
              </div>
            )}
          </dl>

          {(result.landedCostBrlLow != null || result.currentSellers.length > 0) && (
            <div className="rounded-md bg-sage/5 px-3 py-2 text-xs text-sage">
              {result.currentSellers.length > 0 && <p>Found {result.currentSellers.length} current listing(s).</p>}
              {result.landedCostBrlLow != null && result.landedCostBrlHigh != null && (
                <p>
                  Expected landed cost: R${result.landedCostBrlLow.toFixed(0)}–{result.landedCostBrlHigh.toFixed(0)}
                </p>
              )}
            </div>
          )}

          {result.similarProducts.length > 0 && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Similar products</p>
              {result.similarProducts.map((p, i) => (
                <p key={i} className="text-xs text-ink">
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-indigo hover:underline">
                      {p.name}
                    </a>
                  ) : (
                    p.name
                  )}
                </p>
              ))}
            </div>
          )}

          {result.productName && (
            <button
              type="button"
              onClick={handleRequestThis}
              disabled={isPending}
              className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
            >
              Request this item
            </button>
          )}
        </div>
      )}
    </div>
  );
}
