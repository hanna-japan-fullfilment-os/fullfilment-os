import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewSourcingRequestForm } from "./NewSourcingRequestForm";
import { listMySourcingRequests } from "@/lib/services/sourcing-agent";

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "text-sage",
  PAUSED: "text-slate-muted",
  FULFILLED: "text-indigo",
  CANCELLED: "text-vermilion",
};

export default async function SourcingRequestsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const requests = await listMySourcingRequests(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Personal Sourcing Agent"
        title="Ongoing sourcing requests"
        description="Hanna checks these on a schedule and lets you know when something matching turns up — never purchases automatically."
      />

      <div className="mb-6">
        <NewSourcingRequestForm />
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No sourcing requests yet" body="Start one above." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Link
              key={r.id}
              href={`/customer/sourcing-requests/${r.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-4 hover:border-indigo"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{r.description}</p>
                <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[r.status]}`}>
                  {r.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {r.max_price_brl && `Max R$${r.max_price_brl.toFixed(2)}`}
                {r.last_checked_at && ` · Last checked ${new Date(r.last_checked_at).toLocaleDateString()}`}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
