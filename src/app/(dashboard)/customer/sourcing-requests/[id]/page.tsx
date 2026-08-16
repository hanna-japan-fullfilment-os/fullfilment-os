import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { StatusControl } from "./StatusControl";
import { getFindingsForRequest } from "@/lib/services/sourcing-agent";
import type { SourcingRequestStatus } from "../actions";

export default async function SourcingRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: sourcingRequest } = await supabase.from("sourcing_requests").select("*").eq("id", id).single();

  if (!sourcingRequest) {
    notFound();
  }

  const findings = await getFindingsForRequest(supabase, id);

  return (
    <div>
      <PageHeader eyebrow="Personal Sourcing Agent" title={sourcingRequest.description} />

      <div className="mb-6 flex items-center justify-between rounded-lg border border-sand-border bg-white/60 p-4">
        <div className="text-xs text-slate-muted">
          {sourcingRequest.max_price_brl && <p>Max landed cost: R${sourcingRequest.max_price_brl.toFixed(2)}</p>}
          {sourcingRequest.condition_requirement && <p>Condition: {sourcingRequest.condition_requirement}</p>}
          {sourcingRequest.last_checked_at && (
            <p>Last checked: {new Date(sourcingRequest.last_checked_at).toLocaleString()}</p>
          )}
        </div>
        <StatusControl requestId={sourcingRequest.id} currentStatus={sourcingRequest.status as SourcingRequestStatus} />
      </div>

      <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">Findings</h2>
      {findings.length === 0 ? (
        <p className="text-sm text-slate-muted">Nothing found yet — Hanna checks on a schedule.</p>
      ) : (
        <div className="space-y-3">
          {findings.map((f) => (
            <div key={f.id} className="rounded-lg border border-sand-border bg-white/60 p-4">
              <p className="text-xs text-slate-muted">{new Date(f.found_at).toLocaleString()}</p>
              <p className="mt-1 text-sm text-ink">{f.summary}</p>
              {f.suggestions.length > 0 && (
                <div className="mt-2 space-y-1">
                  {f.suggestions.map((s, i) => (
                    <div key={i} className="rounded-md bg-indigo/5 px-3 py-2 text-xs">
                      <p className="font-medium text-ink">{s.productName}</p>
                      {s.estimatedFinalCostBrlLow !== null && s.estimatedFinalCostBrlHigh !== null && (
                        <p className="text-slate-muted">
                          Est. R${s.estimatedFinalCostBrlLow.toFixed(0)}–{s.estimatedFinalCostBrlHigh.toFixed(0)}
                        </p>
                      )}
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-indigo hover:underline">
                          View listing
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
