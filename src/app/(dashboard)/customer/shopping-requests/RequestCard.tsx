"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { cancelShoppingRequest, approveQuotation } from "./actions";
import type { PersonalShoppingRequest, Quotation } from "@/lib/types";
import type { SellerRiskAssessment } from "@/lib/services/seller-risk";

const STATUS_LABELS: Record<PersonalShoppingRequest["status"], string> = {
  REQUESTED: "Awaiting quote",
  QUOTED: "Quote ready",
  APPROVED: "Payment confirmed",
  REJECTED: "Quote declined",
  EXPIRED: "Quote expired",
  PURCHASING: "Being purchased",
  PURCHASED: "Purchased — on its way to Japan warehouse",
  CANCELLED: "Cancelled",
};

const STATUS_COLORS: Record<PersonalShoppingRequest["status"], string> = {
  REQUESTED: "text-slate-muted",
  QUOTED: "text-indigo",
  APPROVED: "text-sage",
  REJECTED: "text-vermilion",
  EXPIRED: "text-vermilion",
  PURCHASING: "text-indigo",
  PURCHASED: "text-sage",
  CANCELLED: "text-slate-muted",
};

export function RequestCard({
  request,
}: {
  request: PersonalShoppingRequest & { quotations: Quotation[]; seller_risk_assessments: SellerRiskAssessment | null };
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const latestQuotation = request.quotations
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

  const canCancel = request.status === "REQUESTED" || request.status === "QUOTED";
  const isExpired = latestQuotation && new Date(latestQuotation.expires_at) < new Date();

  function handleCancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelShoppingRequest(request.id);
      if (result.error) setError(result.error);
    });
  }

  function handleApprove() {
    if (!latestQuotation) return;
    setError(null);
    startTransition(async () => {
      const result = await approveQuotation(latestQuotation.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      }
      // Mocked path: page will refresh via revalidatePath on the server action.
    });
  }

  return (
    <div className="rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="mb-3 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-ink">{request.description}</p>
          {request.product_url && (
            <a
              href={request.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo hover:underline"
            >
              View product link
            </a>
          )}
          <div>
            <Link href={`/customer/shopping-requests/${request.id}/timeline`} className="text-xs text-indigo hover:underline">
              View full order timeline
            </Link>
          </div>
        </div>
        <div className="text-right">
          <span className={`block text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[request.status]}`}>
            {STATUS_LABELS[request.status]}
          </span>
          {request.purchase_mode !== "BUY_FOR_ME" && (
            <span className="mt-1 block text-[10px] uppercase tracking-wide text-indigo">
              {request.purchase_mode.replace(/_/g, " ")}
            </span>
          )}
        </div>
      </div>

      {(request.size || request.color || request.model || request.budget_jpy) && (
        <p className="mt-2 text-xs text-slate-muted">
          {[
            request.size && `Size: ${request.size}`,
            request.color && `Color: ${request.color}`,
            request.model && `Model: ${request.model}`,
            request.budget_jpy && `Budget: ¥${request.budget_jpy.toLocaleString()}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      {request.seller_risk_assessments && (
        <div className="mt-3 rounded-md border border-sand-border bg-paper px-3 py-2">
          <p
            className={`text-xs font-semibold ${
              request.seller_risk_assessments.hanna_recommendation === "LOW"
                ? "text-sage"
                : request.seller_risk_assessments.hanna_recommendation === "MEDIUM"
                  ? "text-indigo"
                  : "text-vermilion"
            }`}
          >
            Hanna Risk Rating: {request.seller_risk_assessments.hanna_recommendation}
          </p>
          {request.seller_risk_assessments.notes && (
            <p className="mt-1 text-xs text-slate-muted">{request.seller_risk_assessments.notes}</p>
          )}
        </div>
      )}

      {latestQuotation && request.status === "QUOTED" && (
        <div className="mt-4 rounded-md border border-indigo/30 bg-indigo/5 p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-muted">Quotation</p>
          <div className="space-y-1 text-sm text-ink">
            <div className="flex justify-between">
              <span className="text-slate-muted">Product price</span>
              <span>¥{latestQuotation.product_price_jpy.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-muted">Domestic Japan shipping</span>
              <span>¥{latestQuotation.domestic_shipping_jpy.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-muted">Hanna service fee</span>
              <span>¥{latestQuotation.service_fee_jpy.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-muted">Estimated international shipping</span>
              <span>¥{latestQuotation.estimated_intl_shipping_jpy.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-muted">Estimated import tax</span>
              <span>R${latestQuotation.estimated_import_tax_brl.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-sand-border pt-2 font-semibold">
              <span>Estimated total</span>
              <span>R${latestQuotation.estimated_total_brl.toFixed(2)}</span>
            </div>
          </div>

          {latestQuotation.quotation_type === "ESTIMATED" &&
            latestQuotation.estimated_total_brl_low !== null &&
            latestQuotation.estimated_total_brl_high !== null && (
              <p className="mt-2 rounded-md bg-indigo/5 px-3 py-2 text-xs text-indigo">
                Final cost may vary between R${latestQuotation.estimated_total_brl_low.toFixed(0)} and R$
                {latestQuotation.estimated_total_brl_high.toFixed(0)}.
              </p>
            )}

          {latestQuotation.quotation_type === "PROTECTED" && (
            <div className="mt-2 rounded-md bg-sage/5 px-3 py-2 text-xs">
              <p className="font-semibold text-sage">
                Protected quotation
                {latestQuotation.protection_premium_jpy && ` (+¥${latestQuotation.protection_premium_jpy.toLocaleString()})`}
              </p>
              {latestQuotation.guaranteed_component_labels && (
                <p className="mt-1 text-sage">Guaranteed: {latestQuotation.guaranteed_component_labels.join(", ")}</p>
              )}
              {latestQuotation.variable_component_labels && (
                <p className="mt-1 text-slate-muted">
                  Still variable: {latestQuotation.variable_component_labels.join(", ")}
                </p>
              )}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-muted">
            Exchange rate used: ¥1 = R${latestQuotation.exchange_rate_used.toFixed(4)}
            {latestQuotation.expected_purchase_date && ` · Purchase by ${latestQuotation.expected_purchase_date}`}
            {latestQuotation.expected_delivery_date && ` · Delivery by ${latestQuotation.expected_delivery_date}`}
          </p>
          {isExpired ? (
            <p className="mt-3 text-xs font-medium text-vermilion">
              This quotation has expired — ask us for a new one.
            </p>
          ) : (
            <button
              type="button"
              onClick={handleApprove}
              disabled={isPending}
              className="mt-3 rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
            >
              {isPending ? "Redirecting..." : "Approve & Pay"}
            </button>
          )}
        </div>
      )}

      {canCancel && (
        <button
          type="button"
          onClick={handleCancel}
          disabled={isPending}
          className="mt-3 text-xs font-medium text-vermilion hover:underline disabled:opacity-50"
        >
          Cancel request
        </button>
      )}
    </div>
  );
}
