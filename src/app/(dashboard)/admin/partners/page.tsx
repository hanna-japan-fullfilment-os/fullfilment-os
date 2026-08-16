import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewPartnerForm } from "./NewPartnerForm";
import { RevenueShareInput } from "./RevenueShareInput";
import { listAllPartners } from "@/lib/services/white-label-partners";

export default async function AdminPartnersPage() {
  const supabase = await createClient();
  const partners = await listAllPartners(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="White-label partners"
        description="Section 47 — branding/attribution over Hanna's existing operations. Revenue share is admin-only, enforced by a database trigger, not just this page."
      />

      <div className="mb-6">
        <NewPartnerForm />
      </div>

      {partners.length === 0 ? (
        <EmptyState title="No partners yet" body="Add one above." />
      ) : (
        <div className="space-y-2">
          {partners.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
              <div>
                <p className="text-sm text-ink">{p.partner_name}</p>
                <p className="text-xs text-slate-muted">
                  {p.partner_type.replace(/_/g, " ")} · {p.status}
                </p>
              </div>
              <RevenueShareInput partnerId={p.id} currentRate={p.revenue_share_rate} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
