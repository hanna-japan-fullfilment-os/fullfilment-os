"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateClaim, addClaimEvent } from "../actions";
import type { Claim, ClaimStatus, ClaimRefundStatus, ClaimResponsibleParty } from "@/lib/services/claims";

const STATUSES: ClaimStatus[] = [
  "OPEN",
  "EVIDENCE_NEEDED",
  "UNDER_REVIEW",
  "AWAITING_THIRD_PARTY",
  "RESOLVED",
  "REJECTED",
  "CLOSED",
];
const REFUND_STATUSES: ClaimRefundStatus[] = ["NOT_APPLICABLE", "PENDING", "APPROVED", "PAID", "DENIED"];
const RESPONSIBLE_PARTIES = ["HANNA", "SELLER", "CARRIER", "CUSTOMER"] as const;

export function ClaimActions({ claim }: { claim: Claim }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState<ClaimStatus>(claim.status);
  const [deadline, setDeadline] = useState(claim.deadline ?? "");
  const [feeJpy, setFeeJpy] = useState(claim.fee_jpy.toString());
  const [refundAmountJpy, setRefundAmountJpy] = useState(claim.refund_amount_jpy?.toString() ?? "");
  const [refundStatus, setRefundStatus] = useState<ClaimRefundStatus>(claim.refund_status);
  const [resolutionNotes, setResolutionNotes] = useState(claim.resolution_notes ?? "");
  const [responsibleParty, setResponsibleParty] = useState<ClaimResponsibleParty | "">(claim.responsible_party ?? "");
  const [expectedResponseDate, setExpectedResponseDate] = useState(claim.expected_response_date ?? "");

  const [eventAction, setEventAction] = useState("");
  const [eventNotes, setEventNotes] = useState("");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateClaim(claim.id, {
        status,
        deadline: deadline || undefined,
        feeJpy: feeJpy ? Number(feeJpy) : undefined,
        refundAmountJpy: refundAmountJpy ? Number(refundAmountJpy) : undefined,
        refundStatus,
        resolutionNotes: resolutionNotes || undefined,
        responsibleParty: responsibleParty || undefined,
        expectedResponseDate: expectedResponseDate || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!eventAction.trim()) {
      setError("Describe the action taken");
      return;
    }
    startTransition(async () => {
      const result = await addClaimEvent(claim.id, eventAction, eventNotes || undefined);
      if (result.error) {
        setError(result.error);
        return;
      }
      setEventAction("");
      setEventNotes("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Update claim
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClaimStatus)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Deadline</label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Fee (¥)</label>
            <input
              type="number"
              min="0"
              value={feeJpy}
              onChange={(e) => setFeeJpy(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Refund amount (¥)
            </label>
            <input
              type="number"
              min="0"
              value={refundAmountJpy}
              onChange={(e) => setRefundAmountJpy(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Refund status
            </label>
            <select
              value={refundStatus}
              onChange={(e) => setRefundStatus(e.target.value as ClaimRefundStatus)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              {REFUND_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Responsible party
            </label>
            <select
              value={responsibleParty}
              onChange={(e) => setResponsibleParty(e.target.value as ClaimResponsibleParty | "")}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option value="">Not set</option>
              {RESPONSIBLE_PARTIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Expected response date
            </label>
            <input
              type="date"
              value={expectedResponseDate}
              onChange={(e) => setExpectedResponseDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Resolution notes
          </label>
          <textarea
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
      </form>

      <form onSubmit={handleAddEvent} className="space-y-3 rounded-lg border border-sand-border bg-white/60 p-6">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Log an action taken
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={eventAction}
            onChange={(e) => setEventAction(e.target.value)}
            placeholder="e.g. CONTACTED_SELLER"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="text"
            value={eventNotes}
            onChange={(e) => setEventNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
        >
          {isPending ? "Adding..." : "Add to timeline"}
        </button>
      </form>
    </div>
  );
}
