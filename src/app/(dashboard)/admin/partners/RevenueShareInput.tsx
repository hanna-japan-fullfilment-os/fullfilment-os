"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setRevenueShareRateAction } from "./actions";

export function RevenueShareInput({ partnerId, currentRate }: { partnerId: string; currentRate: number | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rate, setRate] = useState(currentRate !== null ? (currentRate * 100).toString() : "");

  function handleSave() {
    startTransition(async () => {
      await setRevenueShareRateAction(partnerId, Number(rate) / 100);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        value={rate}
        onChange={(e) => setRate(e.target.value)}
        placeholder="%"
        className="w-16 rounded-md border border-sand-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
      />
      <span className="text-xs text-slate-muted">%</span>
      <button
        type="button"
        onClick={handleSave}
        disabled={isPending}
        className="rounded-md bg-indigo px-2 py-1 text-xs font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
      >
        Set
      </button>
    </div>
  );
}
