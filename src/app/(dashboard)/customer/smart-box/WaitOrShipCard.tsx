import type { WaitOrShipResult } from "@/lib/services/wait-or-ship";

const RECOMMENDATION_STYLES: Record<string, string> = {
  SHIP_NOW: "border-vermilion/40 bg-vermilion/5",
  WAIT: "border-sage/40 bg-sage/5",
  INSUFFICIENT_DATA: "border-sand-border bg-white/60",
};

const RECOMMENDATION_LABELS: Record<string, string> = {
  SHIP_NOW: "Ship now",
  WAIT: "Wait",
  INSUFFICIENT_DATA: "Not enough data yet",
};

export function WaitOrShipCard({ result }: { result: WaitOrShipResult }) {
  if (result.currentStoredPackageCount === 0) {
    return null;
  }

  return (
    <div className={`rounded-lg border p-6 ${RECOMMENDATION_STYLES[result.recommendation]}`}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Wait or ship?
        </h2>
        <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-paper">
          {RECOMMENDATION_LABELS[result.recommendation]}
        </span>
      </div>

      <p className="text-sm text-ink">{result.summary}</p>

      {result.pendingPurchases.length > 0 && (
        <div className="mt-3 text-xs text-slate-muted">
          <p className="font-medium text-ink">Pending purchases:</p>
          {result.pendingPurchases.map((p) => (
            <p key={p.requestId}>
              • {p.description} {p.expectedDeliveryDate ? `— expected ${p.expectedDeliveryDate}` : "— no delivery estimate yet"}
            </p>
          ))}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-muted">
        {result.freeStorageDaysRemaining !== null && (
          <p>Free storage days left: {result.freeStorageDaysRemaining}</p>
        )}
        {result.shipNowEstimatedPriceJpy !== null && (
          <p>Ship now estimate: ¥{result.shipNowEstimatedPriceJpy.toLocaleString()}</p>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-muted/80">
        {result.storageFeeNote} {result.exchangeRateNote}
      </p>
    </div>
  );
}
