"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resolveExceptionAction } from "./actions";
import type { WarehouseException } from "@/lib/services/warehouse-exceptions";

const TYPE_LABEL: Record<string, string> = {
  UNKNOWN_RECIPIENT: "Unknown recipient",
  TRACKING_NOT_REGISTERED: "Tracking not registered",
  DAMAGED_ARRIVAL: "Damaged arrival",
  WRONG_PRODUCT: "Wrong product",
  MISSING_PRODUCT: "Missing product",
  RESTRICTED_PRODUCT: "Restricted product",
  DANGEROUS_GOODS: "Dangerous goods",
  EXCESSIVE_DIMENSIONS: "Excessive dimensions",
  UNPAID_ORDER: "Unpaid order",
  STORAGE_DEADLINE_REACHED: "Storage deadline reached",
  SELLER_INVOICE_MISSING: "Seller invoice missing",
  CUSTOMER_INSTRUCTIONS_UNCLEAR: "Customer instructions unclear",
  CUSTOMS_INFORMATION_INCOMPLETE: "Customs information incomplete",
};

export function ExceptionRow({ exception }: { exception: WarehouseException & { ownerName: string | null } }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showResolve, setShowResolve] = useState(false);
  const [notes, setNotes] = useState("");

  function handleResolve(status: "RESOLVED" | "CANNOT_RESOLVE") {
    if (!notes.trim()) return;
    startTransition(async () => {
      await resolveExceptionAction(exception.id, notes, status);
      router.refresh();
    });
  }

  const isOverdue = exception.deadline && new Date(exception.deadline) < new Date();

  return (
    <div className="rounded-md border border-sand-border bg-white/60 p-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">{TYPE_LABEL[exception.exception_type]}</p>
          <p className="text-xs text-slate-muted">{exception.description}</p>
        </div>
        <div className="text-right text-xs">
          <p className="text-slate-muted">{exception.ownerName ?? "Unassigned"}</p>
          {exception.deadline && <p className={isOverdue ? "text-vermilion" : "text-slate-muted"}>{new Date(exception.deadline).toLocaleDateString()}</p>}
        </div>
      </div>

      <div className="mt-2">
        {showResolve ? (
          <div className="flex gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Resolution notes"
              className="flex-1 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button
              type="button"
              onClick={() => handleResolve("RESOLVED")}
              disabled={isPending}
              className="rounded-md bg-sage px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
            >
              Resolved
            </button>
            <button
              type="button"
              onClick={() => handleResolve("CANNOT_RESOLVE")}
              disabled={isPending}
              className="rounded-md bg-vermilion px-3 py-1 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-50"
            >
              Cannot resolve
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setShowResolve(true)} className="text-xs text-indigo hover:underline">
            Resolve
          </button>
        )}
      </div>
    </div>
  );
}
