import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listLandedCostRules } from "@/lib/services/landed-cost-rules";

export default async function LandedCostRulesPage() {
  const supabase = await createClient();
  const { data: rules } = await listLandedCostRules(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Brazil landed-cost rules"
        description="Versioned import tax rules the landed-cost calculator uses — never hardcoded in application code, so a rule change never needs a deploy."
      />

      <div className="mb-6">
        <Link
          href="/admin/landed-cost-rules/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          + New rule version
        </Link>
      </div>

      {!rules || rules.length === 0 ? (
        <EmptyState title="No rules yet" body="Add the first landed-cost rule version." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Effective</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Import tax + ICMS</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    <Link
                      href={`/admin/landed-cost-rules/${r.id}`}
                      className="font-[family-name:var(--font-mono)] hover:text-indigo hover:underline"
                    >
                      {r.rule_version}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{r.effective_date}</td>
                  <td className="px-4 py-3 text-slate-muted">{r.destination_state || "All states"}</td>
                  <td className="px-4 py-3 text-slate-muted">
                    {r.import_tax_percent}% + {r.icms_percent}%
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${r.active ? "text-sage" : "text-slate-muted"}`}>
                      {r.active ? "Active" : "Inactive"}
                    </span>
                    {r.needs_verification && (
                      <span className="ml-2 text-xs font-medium text-vermilion">Needs verification</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
