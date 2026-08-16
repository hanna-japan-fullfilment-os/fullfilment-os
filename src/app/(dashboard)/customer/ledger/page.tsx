import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getCustomerLedger, computeLedgerTotals } from "@/lib/services/financial-ledger";

const ENTRY_TYPE_LABELS: Record<string, string> = {
  DEPOSIT: "Deposit",
  PRODUCT_PAYMENT: "Quotation payment",
  JAPANESE_SALES_TAX: "Japanese sales tax",
  DOMESTIC_SHIPPING: "Domestic shipping",
  MARKETPLACE_FEE: "Marketplace fee",
  HANNA_SHOPPING_FEE: "Hanna shopping fee",
  PROTECTION_PREMIUM: "Protection premium",
  INSPECTION_FEE: "Inspection fee",
  STORAGE_FEE: "Storage fee",
  PACKAGING_FEE: "Packaging fee",
  INTERNATIONAL_SHIPPING: "International shipping",
  INSURANCE: "Insurance",
  REFUND: "Refund",
  CREDIT: "Credit",
  CURRENCY_CONVERSION: "Currency conversion",
};

export default async function LedgerPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const entries = await getCustomerLedger(supabase, user!.id);
  const totals = computeLedgerTotals(entries);

  return (
    <div>
      <PageHeader
        eyebrow="Financial ledger"
        title="Every charge, in one place"
        description="No unexplained additional fees — every entry here traces to a real payment or refund."
      />

      <div className="mb-6 grid grid-cols-2 gap-4 rounded-lg border border-sand-border bg-white/60 p-6 sm:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Charged (¥)</p>
          <p className="text-sm font-semibold text-ink">¥{totals.totalChargedJpy.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Charged (R$)</p>
          <p className="text-sm font-semibold text-ink">R${totals.totalChargedBrl.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Credited (¥)</p>
          <p className="text-sm font-semibold text-sage">¥{totals.totalCreditedJpy.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Credited (R$)</p>
          <p className="text-sm font-semibold text-sage">R${totals.totalCreditedBrl.toFixed(2)}</p>
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="No entries yet" body="Charges and refunds will appear here as they happen." />
      ) : (
        <div className="space-y-2">
          {entries.map((e) => (
            <div key={e.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
              <div>
                <p className="text-sm text-ink">{ENTRY_TYPE_LABELS[e.entry_type] ?? e.entry_type}</p>
                <p className="text-xs text-slate-muted">{e.description}</p>
                <p className="text-[11px] text-slate-muted/70">{new Date(e.created_at).toLocaleString()}</p>
              </div>
              <p className={`text-sm font-semibold ${e.amount < 0 ? "text-sage" : "text-ink"}`}>
                {e.amount < 0 ? "−" : ""}
                {e.currency === "JPY" ? "¥" : "R$"}
                {Math.abs(e.amount).toLocaleString(undefined, { minimumFractionDigits: e.currency === "BRL" ? 2 : 0 })}
              </p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-slate-muted">
        This ledger reflects every automated payment event in your account — quotation payments, shipment
        payments, inspection fees, and claim refunds. Storage fees beyond the free period, a separate packaging
        fee, insurance, and marketplace fees are not yet automatically billed or logged here — see our team if
        you have questions about a charge not shown.
      </p>
    </div>
  );
}
