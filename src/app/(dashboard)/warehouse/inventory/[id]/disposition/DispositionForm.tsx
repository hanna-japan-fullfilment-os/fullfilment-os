"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateDispositionAction } from "./actions";
import type { DispositionRequest, DispositionStatus } from "@/lib/services/disposition-requests";

const STATUSES: DispositionStatus[] = ["REQUESTED", "IN_PROGRESS", "COMPLETE", "CANCELLED"];

export function DispositionForm({ packageId, dispositionRequest }: { packageId: string; dispositionRequest: DispositionRequest }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState<DispositionStatus>(dispositionRequest.status);
  const [resaleFee, setResaleFee] = useState(dispositionRequest.resale_fee_jpy?.toString() ?? "");
  const [proceeds, setProceeds] = useState(dispositionRequest.proceeds_jpy?.toString() ?? "");
  const [notes, setNotes] = useState(dispositionRequest.notes ?? "");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateDispositionAction(packageId, dispositionRequest.id, {
        status,
        resaleFeeJpy: resaleFee ? Number(resaleFee) : undefined,
        proceedsJpy: proceeds ? Number(proceeds) : undefined,
        notes: notes || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">
        Customer chose: {dispositionRequest.disposition_type.replace(/_/g, " ")}
      </p>
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as DispositionStatus)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Resale fee (¥)"
          value={resaleFee}
          onChange={(e) => setResaleFee(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
        <input
          type="number"
          placeholder="Proceeds to customer (¥)"
          value={proceeds}
          onChange={(e) => setProceeds(e.target.value)}
          className="rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes"
        rows={2}
        className="w-full rounded-md border border-sand-border bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
