import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PurchaseOrderForm } from "./PurchaseOrderForm";
import { ApproveButton } from "./ApproveButton";
import { listMembers, listPurchaseOrders } from "@/lib/services/b2b-accounts";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "text-slate-muted",
  PENDING_APPROVAL: "text-vermilion",
  APPROVED: "text-sage",
  REJECTED: "text-vermilion",
  FULFILLED: "text-sage",
};

export default async function BusinessAccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: account } = await supabase.from("business_accounts").select("*").eq("id", id).maybeSingle();
  if (!account) notFound();

  const [members, orders] = await Promise.all([listMembers(supabase, id), listPurchaseOrders(supabase, id)]);
  const myMembership = members.find((m) => m.user_id === user!.id);

  return (
    <div>
      <PageHeader eyebrow="B2B" title={account.company_name} description={account.business_type.replace(/_/g, " ")} />

      <div className="mb-6">
        <PurchaseOrderForm businessAccountId={id} />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-ink">Purchase orders</h2>
      <div className="mb-6 space-y-2">
        {orders.map((po) => (
          <div key={po.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
            <div>
              <p className="text-sm text-ink">{po.po_number}</p>
              <p className="text-xs text-slate-muted">
                R${po.total_estimated_brl.toFixed(2)}
                {po.cost_center && ` · ${po.cost_center}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[po.status] ?? "text-ink"}`}>{po.status.replace(/_/g, " ")}</span>
              {po.status === "PENDING_APPROVAL" && myMembership && myMembership.role !== "MEMBER" && (
                <ApproveButton businessAccountId={id} poId={po.id} />
              )}
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-ink">Team members</h2>
      <div className="space-y-1">
        {members.map((m) => (
          <p key={m.user_id} className="text-xs text-slate-muted">
            {m.fullName} — <span className="text-ink">{m.role}</span>
            {m.approval_limit_brl !== null && ` (limit: R$${m.approval_limit_brl.toFixed(2)})`}
          </p>
        ))}
      </div>
    </div>
  );
}
