import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getWalletSummary } from "@/lib/services/hanna-wallet";

const TRANSACTION_LABELS: Record<string, string> = {
  DEPOSIT: "Deposit",
  CASHBACK: "Cashback",
  PROMOTIONAL_CREDIT: "Promotional credit",
  REFERRAL_REWARD: "Referral reward",
  REFUND_TO_WALLET: "Refund to wallet",
  SPEND: "Spent",
  ADJUSTMENT: "Adjustment",
};

export default async function WalletPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const wallet = await getWalletSummary(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Hanna Wallet"
        title="Your store credit balance"
        description="Internal credit toward future purchases — not a bank account. Deposits, cashback, and refunds all show up here."
      />

      <div className="mb-6 grid grid-cols-3 gap-4 rounded-lg border border-sand-border bg-white/60 p-6">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Available</p>
          <p className="text-lg font-semibold text-sage">R${wallet.availableBrl.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Reserved</p>
          <p className="text-lg font-semibold text-indigo">R${wallet.reservedBrl.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Total balance</p>
          <p className="text-lg font-semibold text-ink">R${wallet.totalBalanceBrl.toFixed(2)}</p>
        </div>
      </div>

      {wallet.autoApprovalLimitJpy && (
        <p className="mb-6 rounded-md bg-indigo/5 px-3 py-2 text-xs text-indigo">
          Staff have set an auto-approval reference limit of ¥{wallet.autoApprovalLimitJpy.toLocaleString()} on
          your account. This is currently informational only — every purchase still goes through normal
          confirmation.
        </p>
      )}

      {wallet.reservations.filter((r) => r.status === "ACTIVE").length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Active reservations
          </h2>
          {wallet.reservations
            .filter((r) => r.status === "ACTIVE")
            .map((r) => (
              <div key={r.id} className="text-sm">
                <span className="font-semibold text-indigo">R${r.amount_brl.toFixed(2)}</span>
                <span className="text-slate-muted"> — {r.notes || "Reserved"}</span>
              </div>
            ))}
        </div>
      )}

      {wallet.transactions.length === 0 ? (
        <EmptyState title="No transactions yet" body="Deposits, cashback, and refunds will appear here." />
      ) : (
        <div className="space-y-2">
          {wallet.transactions.map((t) => (
            <div key={t.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
              <div>
                <p className="text-sm text-ink">{TRANSACTION_LABELS[t.transaction_type] ?? t.transaction_type}</p>
                {t.notes && <p className="text-xs text-slate-muted">{t.notes}</p>}
                <p className="text-[11px] text-slate-muted/70">{new Date(t.created_at).toLocaleString()}</p>
              </div>
              <p className={`text-sm font-semibold ${t.amount_brl < 0 ? "text-vermilion" : "text-sage"}`}>
                {t.amount_brl < 0 ? "−" : "+"}R${Math.abs(t.amount_brl).toFixed(2)}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-slate-muted">
        Hanna Wallet is internal store credit, not a held-funds account — deposits reflect money already
        received through your quotation and shipment payments, plus cashback, promotional credits, and
        refunds. Family account sharing isn&apos;t available yet.
      </p>
    </div>
  );
}
