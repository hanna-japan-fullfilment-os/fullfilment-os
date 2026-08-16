import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ResolveButton } from "./ResolveButton";
import { getHandoffContext } from "@/lib/services/human-handoff";

export default async function HandoffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const context = await getHandoffContext(supabase, id);

  if (!context.handoff) notFound();

  return (
    <div>
      <PageHeader eyebrow="Warehouse · Handoff" title={context.customer?.fullName ?? "Unknown customer"} />

      <div className="mb-6 rounded-lg border border-vermilion/30 bg-vermilion/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-vermilion">Detected issue</p>
        <p className="text-sm text-ink">{context.handoff.detected_issue}</p>
        {context.handoff.customer_preferred_resolution && (
          <>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-vermilion">Customer&apos;s preferred resolution</p>
            <p className="text-sm text-ink">{context.handoff.customer_preferred_resolution}</p>
          </>
        )}
      </div>

      {context.suggestedActions.length > 0 && (
        <div className="mb-6 rounded-md bg-indigo/5 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo">Suggested actions</p>
          <ul className="mt-1 space-y-0.5 text-sm text-ink">
            {context.suggestedActions.map((a, i) => (
              <li key={i}>• {a}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-sand-border bg-white/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">Customer information</p>
          {context.customer ? (
            <div className="text-sm text-ink">
              <p>{context.customer.email}</p>
              {context.customer.phone && <p>{context.customer.phone}</p>}
              {context.customer.country && <p>{context.customer.country}</p>}
            </div>
          ) : (
            <p className="text-xs text-slate-muted">No profile found</p>
          )}
        </div>

        <div className="rounded-lg border border-sand-border bg-white/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">Relevant deadlines</p>
          {context.upcomingDeadlines.length === 0 ? (
            <p className="text-xs text-slate-muted">None found</p>
          ) : (
            context.upcomingDeadlines.map((d, i) => (
              <p key={i} className="text-sm text-ink">
                {d.label}: {d.date}
              </p>
            ))
          )}
        </div>

        <div className="rounded-lg border border-sand-border bg-white/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">Order history</p>
          {context.orderHistory.length === 0 ? (
            <p className="text-xs text-slate-muted">None found</p>
          ) : (
            context.orderHistory.map((o, i) => (
              <p key={i} className="text-sm text-ink">
                {o.description} — <span className="text-xs text-slate-muted">{o.status}</span>
              </p>
            ))
          )}
        </div>

        <div className="rounded-lg border border-sand-border bg-white/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">Current packages</p>
          {context.currentPackages.length === 0 ? (
            <p className="text-xs text-slate-muted">None found</p>
          ) : (
            context.currentPackages.map((p, i) => (
              <p key={i} className="text-sm text-ink">
                {p.merchant ?? "Package"} — <span className="text-xs text-slate-muted">{p.status}</span>
              </p>
            ))
          )}
        </div>
      </div>

      {context.previousMessages.length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-muted">Previous messages</p>
          {context.previousMessages.map((m, i) => (
            <p key={i} className="text-sm text-ink">
              <span className="text-xs text-slate-muted">{m.direction === "INBOUND" ? "Customer" : "Hanna"}:</span> {m.content}
            </p>
          ))}
        </div>
      )}

      {context.handoff.status !== "RESOLVED" && <ResolveButton handoffId={context.handoff.id} />}
    </div>
  );
}
