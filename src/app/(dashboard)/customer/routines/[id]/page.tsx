import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getRoutineDetail, getRoutineIngredientCompatibility } from "@/lib/services/routine-shopping";

const STATUS_COLORS: Record<string, string> = {
  REQUESTED: "text-slate-muted",
  QUOTED: "text-indigo",
  APPROVED: "text-sage",
  PURCHASING: "text-indigo",
  PURCHASED: "text-sage",
  REJECTED: "text-vermilion",
  CANCELLED: "text-vermilion",
  EXPIRED: "text-vermilion",
};

export default async function RoutineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [detail, compatibilityIssues] = await Promise.all([
    getRoutineDetail(supabase, id),
    getRoutineIngredientCompatibility(supabase, user!.id, id),
  ]);

  if (!detail.routine) {
    notFound();
  }

  return (
    <div>
      <PageHeader eyebrow="Routine Shopping" title={detail.routine.name} />

      <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
        <p className="text-xs uppercase tracking-wide text-slate-muted">Running landed cost total</p>
        <p className="text-lg font-semibold text-ink">
          R${detail.totalLandedCostBrl.toFixed(2)}
          {!detail.allApproved && <span className="ml-2 text-xs font-normal text-slate-muted">(some steps not yet quoted)</span>}
        </p>
      </div>

      {compatibilityIssues.length > 0 && (
        <div className="mb-6 rounded-md border border-vermilion/30 bg-vermilion/5 px-4 py-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-vermilion">
            Ingredient compatibility
          </p>
          {compatibilityIssues.map((issue, i) => (
            <p key={i} className="text-sm text-ink">
              <span className="font-medium">{issue.stepName}</span> ({issue.productName}): {issue.issue}
            </p>
          ))}
        </div>
      )}

      <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Steps</h2>
      <div className="space-y-2">
        {detail.requests.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-md border border-sand-border bg-white/60 p-3">
            <div>
              <p className="text-sm text-ink">
                {r.routine_step_order}. {r.routine_step_name}
              </p>
              <p className="text-xs text-slate-muted">{r.description}</p>
            </div>
            <div className="text-right">
              <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[r.status] ?? "text-slate-muted"}`}>
                {r.status}
              </span>
              {r.approvedTotalBrl !== null && <p className="text-xs text-ink">R${r.approvedTotalBrl.toFixed(2)}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
