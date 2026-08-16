import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { QuoteForm } from "./QuoteForm";
import { PurchaseActions } from "./PurchaseActions";
import { SellerRiskWidget } from "./SellerRiskWidget";
import type { PersonalShoppingRequest, Profile, Quotation } from "@/lib/types";
import type { SellerRiskAssessment } from "@/lib/services/seller-risk";

interface RequestWithDetails extends PersonalShoppingRequest {
  profiles: Profile | null;
  quotations: Quotation[];
  seller_risk_assessments: SellerRiskAssessment | null;
}

export default async function StaffShoppingRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("personal_shopping_requests")
    .select("*, profiles(*), quotations(*), seller_risk_assessments(*)")
    .eq("id", id)
    .single<RequestWithDetails>();

  if (!request) {
    notFound();
  }

  const canQuote = request.status === "REQUESTED" || request.status === "QUOTED";
  const sortedQuotations = request.quotations
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Personal Shopping"
        title={request.profiles?.full_name || "Request"}
        description={`${request.description} · Status: ${request.status}`}
      />

      <div className="mb-6 rounded-md border border-indigo/30 bg-indigo/5 px-4 py-3">
        <p className="text-sm font-semibold text-indigo">{request.purchase_mode.replace(/_/g, " ")}</p>
        {request.purchase_mode === "BID_FOR_ME" && (
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-ink">
            <div>
              <dt className="text-slate-muted">Max bid</dt>
              <dd>¥{Number(request.mode_details.maxBidJpy ?? 0).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Shipping ceiling</dt>
              <dd>{request.mode_details.shippingCostCeilingJpy ? `¥${Number(request.mode_details.shippingCostCeilingJpy).toLocaleString()}` : "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Required condition</dt>
              <dd>{(request.mode_details.requiredCondition as string) || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Auto-bid authorized</dt>
              <dd>{request.mode_details.autoBidAuthorized ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Similar listing OK</dt>
              <dd>{request.mode_details.allowSimilarListing ? "Yes" : "No"}</dd>
            </div>
          </dl>
        )}
        {request.purchase_mode === "VISIT_STORE_FOR_ME" && (
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-ink">
            <div>
              <dt className="text-slate-muted">Store</dt>
              <dd>{(request.mode_details.storeName as string) || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Location</dt>
              <dd>{(request.mode_details.storeLocation as string) || "—"}</dd>
            </div>
            {Boolean(request.mode_details.eventDetails) && (
              <div className="col-span-2">
                <dt className="text-slate-muted">Event details</dt>
                <dd>{request.mode_details.eventDetails as string}</dd>
              </div>
            )}
          </dl>
        )}
        {request.purchase_mode === "RESERVE_FOR_ME" && (
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-ink">
            <div>
              <dt className="text-slate-muted">Release date</dt>
              <dd>{(request.mode_details.releaseDate as string) || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-muted">Lottery entry required</dt>
              <dd>{request.mode_details.lotteryEntryRequired ? "Yes" : "No"}</dd>
            </div>
            {Boolean(request.mode_details.backupChoice) && (
              <div className="col-span-2">
                <dt className="text-slate-muted">Backup choice</dt>
                <dd>{request.mode_details.backupChoice as string}</dd>
              </div>
            )}
          </dl>
        )}
      </div>

      <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Request details
        </h2>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-muted">Customer</dt>
            <dd className="text-ink">{request.profiles?.email}</dd>
          </div>
          {request.product_url && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Product link</dt>
              <dd>
                <a href={request.product_url} target="_blank" rel="noopener noreferrer" className="text-indigo hover:underline">
                  {request.product_url}
                </a>
              </dd>
            </div>
          )}
          {request.size && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Size</dt>
              <dd className="text-ink">{request.size}</dd>
            </div>
          )}
          {request.color && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Color</dt>
              <dd className="text-ink">{request.color}</dd>
            </div>
          )}
          {request.model && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Model</dt>
              <dd className="text-ink">{request.model}</dd>
            </div>
          )}
          {request.budget_jpy && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Budget</dt>
              <dd className="text-ink">¥{request.budget_jpy.toLocaleString()}</dd>
            </div>
          )}
          {request.preferred_deadline && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-muted">Preferred deadline</dt>
              <dd className="text-ink">{request.preferred_deadline}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mb-6">
        <SellerRiskWidget requestId={request.id} linkedAssessment={request.seller_risk_assessments} />
      </div>

      {canQuote && (
        <div className="mb-6">
          <QuoteForm requestId={request.id} sellerRiskAssessmentId={request.seller_risk_assessments?.id} />
        </div>
      )}

      {(request.status === "APPROVED" || request.status === "PURCHASING") && (
        <div className="mb-6">
          <PurchaseActions requestId={request.id} status={request.status} />
        </div>
      )}

      {sortedQuotations.length > 0 && (
        <div className="rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Quotation history
          </h2>
          <div className="space-y-3">
            {sortedQuotations.map((q) => (
              <div key={q.id} className="rounded-md border border-sand-border p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink">R${q.estimated_total_brl.toFixed(2)}</span>
                  <span className="text-xs text-slate-muted">
                    {q.approved_at
                      ? `Approved ${new Date(q.approved_at).toLocaleDateString()}`
                      : `Sent ${new Date(q.created_at).toLocaleDateString()}`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-muted">
                  Product ¥{q.product_price_jpy.toLocaleString()} · Rate ¥1 = R${q.exchange_rate_used.toFixed(4)} ·
                  Expires {new Date(q.expires_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
