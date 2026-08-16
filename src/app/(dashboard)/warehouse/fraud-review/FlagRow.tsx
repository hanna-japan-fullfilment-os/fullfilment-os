"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resolveFlagAction } from "./actions";
import type { FraudReviewItem } from "@/lib/services/fraud-detection";

const RISK_LABEL: Record<string, string> = {
  STOLEN_PAYMENT_METHOD: "Stolen payment method",
  CHARGEBACK: "Chargeback",
  ACCOUNT_TAKEOVER: "Account takeover",
  RESHIPPING_FRAUD: "Reshipping fraud",
  COUNTERFEIT_DECLARATION: "Counterfeit declaration",
  PROHIBITED_PRODUCT: "Prohibited product",
  SUSPICIOUS_HIGH_VALUE: "Suspicious high-value purchase",
  MULTIPLE_ACCOUNTS: "Multiple accounts",
  MISMATCHED_IDENTITY: "Mismatched identity",
  ILLEGAL_UNDERVALUATION_REQUEST: "Illegal undervaluation request",
  SELLER_COLLUSION_PATTERN: "Seller collusion pattern",
};

function riskColor(score: number): string {
  if (score >= 70) return "text-vermilion";
  if (score >= 40) return "text-amber-600";
  return "text-slate-muted";
}

export function FlagRow({ flag }: { flag: FraudReviewItem & { customerName: string | null } }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showResolve, setShowResolve] = useState(false);
  const [notes, setNotes] = useState("");

  function handleResolve(status: "CLEARED" | "CONFIRMED_ABUSE" | "ACCOUNT_ACTIONED") {
    if (!notes.trim()) return;
    startTransition(async () => {
      await resolveFlagAction(flag.id, notes, status);
      router.refresh();
    });
  }

  return (
    <div className="rounded-md border border-sand-border bg-white/60 p-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">{RISK_LABEL[flag.risk_type]}</p>
          <p className="text-xs text-slate-muted">{flag.customerName ?? "Unknown customer"} — {flag.description}</p>
          {flag.risk_signals.length > 0 && <p className="mt-1 text-xs text-slate-muted italic">{flag.risk_signals.join("; ")}</p>}
        </div>
        <span className={`text-lg font-bold ${riskColor(flag.risk_score)}`}>{flag.risk_score}</span>
      </div>

      <div className="mt-2">
        {showResolve ? (
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Resolution notes"
              className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button type="button" onClick={() => handleResolve("CLEARED")} disabled={isPending} className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50">
              Cleared
            </button>
            <button type="button" onClick={() => handleResolve("CONFIRMED_ABUSE")} disabled={isPending} className="rounded-md bg-vermilion px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50">
              Confirmed abuse
            </button>
            <button type="button" onClick={() => handleResolve("ACCOUNT_ACTIONED")} disabled={isPending} className="rounded-md bg-ink px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50">
              Account actioned
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setShowResolve(true)} className="text-xs text-indigo hover:underline">
            Review
          </button>
        )}
      </div>
    </div>
  );
}
