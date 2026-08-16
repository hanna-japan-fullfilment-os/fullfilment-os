import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listOpenHandoffs } from "@/lib/services/human-handoff";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "text-vermilion",
  IN_PROGRESS: "text-indigo",
};

export default async function HandoffsPage() {
  const supabase = await createClient();
  const handoffs = await listOpenHandoffs(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Human handoffs"
        description="Customers should not need to explain everything again — every handoff opens with full context already assembled."
      />

      {handoffs.length === 0 ? (
        <EmptyState title="No open handoffs" body="Nothing needs a human right now." />
      ) : (
        <div className="space-y-2">
          {handoffs.map((h) => (
            <Link
              key={h.id}
              href={`/warehouse/handoffs/${h.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-4 hover:border-indigo"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">{h.customerName}</p>
                <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[h.status] ?? "text-slate-muted"}`}>
                  {h.status} · {h.trigger_source}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-muted">{h.detected_issue}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
