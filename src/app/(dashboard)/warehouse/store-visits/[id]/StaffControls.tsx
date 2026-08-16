"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmAvailabilityAction, recordFindingAction, uploadMediaAction } from "../actions";
import type { StoreVisitRequest } from "@/lib/services/store-visit-concierge";

export function StaffControls({ request }: { request: StoreVisitRequest }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fee, setFee] = useState("");
  const [price, setPrice] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaNotes, setMediaNotes] = useState("");

  function run(fn: () => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {request.status === "SUBMITTED" && (
        <div className="flex gap-2">
          <input
            type="number"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            placeholder="Service fee (¥)"
            className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <button
            type="button"
            onClick={() => run(() => confirmAvailabilityAction(request.id, Number(fee)))}
            disabled={isPending}
            className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            Confirm availability
          </button>
        </div>
      )}

      {["SPENDING_AUTHORIZED", "VISIT_IN_PROGRESS", "AWAITING_CUSTOMER_APPROVAL"].includes(request.status) && (
        <div className="space-y-2 rounded-md border border-sand-border bg-paper p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Upload live media</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Photo/video URL"
              className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <input
              type="text"
              value={mediaNotes}
              onChange={(e) => setMediaNotes(e.target.value)}
              placeholder="Notes"
              className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  const r = await uploadMediaAction(request.id, { mediaType: "PHOTO", mediaUrl, notes: mediaNotes || undefined });
                  setMediaUrl("");
                  setMediaNotes("");
                  return r;
                })
              }
              disabled={isPending}
              className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
            >
              Upload
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Observed price (¥)"
              className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button
              type="button"
              onClick={() => run(() => recordFindingAction(request.id, Number(price)))}
              disabled={isPending}
              className="rounded-md bg-sage px-3 py-1.5 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
            >
              Record finding & request approval
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
