"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDelayNoticeAction } from "./actions";
import type { LedgerReferenceType } from "@/lib/services/financial-ledger";

interface Props {
  customerId: string;
  referenceType: LedgerReferenceType;
  referenceId: string;
  suggestedStage: string;
}

export function NoticeForm({ customerId, referenceType, referenceId, suggestedStage }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reason, setReason] = useState("");
  const [whoCurrentlyControls, setWhoCurrentlyControls] = useState("");
  const [whatHannaHasDone, setWhatHannaHasDone] = useState("");
  const [whatActionIsAvailable, setWhatActionIsAvailable] = useState("");
  const [newEstimatedDate, setNewEstimatedDate] = useState("");
  const [compensationMayApply, setCompensationMayApply] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reason || !whoCurrentlyControls || !whatHannaHasDone || !whatActionIsAvailable) {
      setError("All fields except new estimated date are required");
      return;
    }

    startTransition(async () => {
      const result = await createDelayNoticeAction({
        customerId,
        referenceType,
        referenceId,
        stage: suggestedStage,
        reason,
        whoCurrentlyControls,
        whatHannaHasDone,
        whatActionIsAvailable,
        newEstimatedDate: newEstimatedDate || undefined,
        compensationMayApply,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep"
      >
        Write delay notice
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-2 rounded-md border border-sand-border bg-paper p-3">
      {error && <p className="text-xs text-vermilion">{error}</p>}
      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (why is it delayed)"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="text"
        value={whoCurrentlyControls}
        onChange={(e) => setWhoCurrentlyControls(e.target.value)}
        placeholder="Who currently controls it"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="text"
        value={whatHannaHasDone}
        onChange={(e) => setWhatHannaHasDone(e.target.value)}
        placeholder="What Hanna has done"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="text"
        value={whatActionIsAvailable}
        onChange={(e) => setWhatActionIsAvailable(e.target.value)}
        placeholder="What action is available to the customer"
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <input
        type="date"
        value={newEstimatedDate}
        onChange={(e) => setNewEstimatedDate(e.target.value)}
        className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <label className="flex items-center gap-2 text-xs text-ink">
        <input type="checkbox" checked={compensationMayApply} onChange={(e) => setCompensationMayApply(e.target.checked)} className="h-4 w-4 accent-indigo" />
        Compensation may apply
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Sending..." : "Send notice"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-muted">
          Cancel
        </button>
      </div>
    </form>
  );
}
