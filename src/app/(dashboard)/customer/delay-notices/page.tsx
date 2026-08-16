import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listMyDelayNotices } from "@/lib/services/delay-detection";

export default async function DelayNoticesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const notices = await listMyDelayNotices(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Delay Notices"
        title="What's happening with delayed items"
        description="When something is late, here's the full picture — not just a new date."
      />

      {notices.length === 0 ? (
        <EmptyState title="No delay notices" body="Nothing of yours is currently flagged as delayed." />
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <div
              key={n.id}
              className={`rounded-lg border p-6 ${n.status === "ACTIVE" ? "border-vermilion/30 bg-vermilion/5" : "border-sand-border bg-white/60"}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-vermilion">{n.stage}</p>
                <span className="text-xs font-medium text-slate-muted">{n.status}</span>
              </div>
              <p className="text-sm text-ink">{n.reason}</p>
              <dl className="mt-3 space-y-1 text-xs text-slate-muted">
                <p>
                  <span className="font-medium text-ink">Who has it:</span> {n.who_currently_controls}
                </p>
                <p>
                  <span className="font-medium text-ink">What Hanna has done:</span> {n.what_hanna_has_done}
                </p>
                <p>
                  <span className="font-medium text-ink">Your options:</span> {n.what_action_is_available}
                </p>
                {n.new_estimated_date && (
                  <p>
                    <span className="font-medium text-ink">New estimate:</span> {n.new_estimated_date}
                  </p>
                )}
                {n.compensation_may_apply && (
                  <p className="text-sage">
                    <span className="font-medium">Compensation may apply.</span> {n.compensation_note}
                  </p>
                )}
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
