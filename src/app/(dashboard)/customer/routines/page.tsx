import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { StartRoutineButton } from "./StartRoutineButton";
import { listRoutineTemplates, listMyRoutines } from "@/lib/services/routine-shopping";

export default async function RoutinesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [templates, myRoutines] = await Promise.all([
    listRoutineTemplates(supabase),
    listMyRoutines(supabase, user!.id),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Routine Shopping"
        title="Build a complete routine, not just one product"
        description="Hanna sources every step, checks ingredient compatibility, totals the real landed cost, and consolidates it into one shipment."
      />

      {myRoutines.length > 0 && (
        <div className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-ink">Your routines</h2>
          <div className="space-y-2">
            {myRoutines.map((r) => (
              <Link
                key={r.id}
                href={`/customer/routines/${r.id}`}
                className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
              >
                <p className="text-sm text-ink">{r.name}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      <h2 className="mb-3 text-sm font-semibold text-ink">Available routine templates</h2>
      {templates.length === 0 ? (
        <EmptyState title="No templates yet" body="Check back soon." />
      ) : (
        <div className="space-y-4">
          {templates.map((t) => (
            <div key={t.id} className="rounded-lg border border-sand-border bg-white/60 p-6">
              <p className="text-sm font-semibold text-ink">{t.name}</p>
              {t.description && <p className="mt-1 text-sm text-slate-muted">{t.description}</p>}
              <ol className="mt-3 space-y-1 text-xs text-slate-muted">
                {t.steps.map((s) => (
                  <li key={s.id}>
                    {s.step_order}. {s.step_name}
                  </li>
                ))}
              </ol>
              <div className="mt-3">
                <StartRoutineButton templateId={t.id} defaultName={t.name} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
