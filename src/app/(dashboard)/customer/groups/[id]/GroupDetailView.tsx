"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inviteMemberAction, contributePackageAction, calculateCostSharesAction } from "../actions";
import type { MemberCostShare } from "@/lib/services/shared-consolidation";

interface Package {
  id: string;
  merchant: string | null;
  description: string | null;
}

export function GroupDetailView({
  groupId,
  isAdmin,
  ownPackages,
}: {
  groupId: string;
  isAdmin: boolean;
  ownPackages: Package[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [shippingCost, setShippingCost] = useState("");
  const [shares, setShares] = useState<MemberCostShare[] | null>(null);

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await inviteMemberAction(groupId, inviteEmail);
      if (result.error) {
        setError(result.error);
        return;
      }
      setInviteEmail("");
      router.refresh();
    });
  }

  function handleContribute(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selectedPackageId) return;
    startTransition(async () => {
      const result = await contributePackageAction(groupId, selectedPackageId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSelectedPackageId("");
      router.refresh();
    });
  }

  function handleCalculate() {
    setError(null);
    if (!shippingCost) return;
    startTransition(async () => {
      const result = await calculateCostSharesAction(groupId, Number(shippingCost));
      setShares(result);
    });
  }

  return (
    <div className="space-y-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      {isAdmin && (
        <form onSubmit={handleInvite} className="flex gap-2 rounded-lg border border-sand-border bg-white/60 p-4">
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Invite by email"
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper hover:bg-indigo-deep disabled:opacity-50"
          >
            Invite
          </button>
        </form>
      )}

      {ownPackages.length > 0 && (
        <form onSubmit={handleContribute} className="flex gap-2 rounded-lg border border-sand-border bg-white/60 p-4">
          <select
            value={selectedPackageId}
            onChange={(e) => setSelectedPackageId(e.target.value)}
            className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          >
            <option value="">Contribute one of your packages...</option>
            {ownPackages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.merchant || p.description || p.id}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isPending || !selectedPackageId}
            className="rounded-md border border-indigo px-4 py-2 text-sm font-medium text-indigo hover:bg-indigo/5 disabled:opacity-50"
          >
            Add
          </button>
        </form>
      )}

      {isAdmin && (
        <div className="rounded-lg border border-sand-border bg-white/60 p-4">
          <div className="flex gap-2">
            <input
              type="number"
              value={shippingCost}
              onChange={(e) => setShippingCost(e.target.value)}
              placeholder="Total shipping cost (¥)"
              className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
            <button
              type="button"
              onClick={handleCalculate}
              disabled={isPending || !shippingCost}
              className="rounded-md bg-sage px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-50"
            >
              Calculate shares
            </button>
          </div>
          {shares && (
            <div className="mt-3 space-y-2">
              {shares.map((s) => (
                <div key={s.customerId} className="flex justify-between text-sm">
                  <span className="text-ink">
                    Member {s.customerId.slice(0, 8)} ({s.contributionCount} item{s.contributionCount === 1 ? "" : "s"})
                  </span>
                  <span className="font-semibold text-ink">
                    ¥{s.allocatedCostJpy.toLocaleString()} ({(s.shareFraction * 100).toFixed(0)}%)
                  </span>
                </div>
              ))}
              <p className="text-xs text-slate-muted">
                This is a computed breakdown only — settle actual transfers manually via Hanna Wallet.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
