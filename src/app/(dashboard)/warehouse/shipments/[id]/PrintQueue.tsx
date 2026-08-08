"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enqueuePrintJob } from "../shipping-actions";
import type { PrintDocumentType, PrintJob } from "@/lib/types";

const STATUS_COLOR: Record<string, string> = {
  PENDING: "text-slate-muted",
  PRINTED: "text-sage",
  FAILED: "text-vermilion",
};

export function PrintQueue({
  shipmentId,
  hasLabel,
  hasPackingSlip,
  initialJobs,
}: {
  shipmentId: string;
  hasLabel: boolean;
  hasPackingSlip: boolean;
  initialJobs: PrintJob[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleEnqueue(documentType: PrintDocumentType) {
    setError(null);
    startTransition(async () => {
      const result = await enqueuePrintJob(shipmentId, documentType);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      {error && <p className="mb-3 text-sm text-vermilion">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handleEnqueue("LABEL")}
          disabled={isPending || !hasLabel}
          className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo disabled:cursor-not-allowed disabled:opacity-50"
        >
          Queue label for printing
        </button>
        <button
          type="button"
          onClick={() => handleEnqueue("PACKING_SLIP")}
          disabled={isPending || !hasPackingSlip}
          className="rounded-md border border-sand-border px-4 py-2 text-sm font-medium text-ink hover:border-indigo disabled:cursor-not-allowed disabled:opacity-50"
        >
          Queue packing slip for printing
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-muted">
        Queued jobs are picked up by the local print agent running at the warehouse. Until that&apos;s set up, use
        the download links above and print directly from your browser.
      </p>

      {initialJobs.length > 0 && (
        <div className="mt-4 space-y-1">
          {initialJobs.map((job) => (
            <div key={job.id} className="flex items-center justify-between text-xs">
              <span className="text-slate-muted">
                {job.document_type === "LABEL" ? "Label" : "Packing slip"} · queued{" "}
                {new Date(job.created_at).toLocaleString()}
              </span>
              <span className={`font-medium ${STATUS_COLOR[job.status] ?? "text-ink"}`}>{job.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
