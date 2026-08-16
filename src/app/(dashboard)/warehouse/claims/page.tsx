import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { listClaimsForStaff } from "@/lib/services/claims";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "text-slate-muted",
  EVIDENCE_NEEDED: "text-vermilion",
  UNDER_REVIEW: "text-indigo",
  AWAITING_THIRD_PARTY: "text-indigo",
  RESOLVED: "text-sage",
  REJECTED: "text-vermilion",
  CLOSED: "text-slate-muted",
};

export default async function StaffClaimsPage() {
  const supabase = await createClient();
  const { data: claims } = await listClaimsForStaff(supabase);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Returns & claims"
        description="Every customer-reported problem — evidence, deadlines, fees, and refund status in one place."
      />

      {!claims || claims.length === 0 ? (
        <EmptyState title="No claims" body="Customer-reported problems will appear here." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Refund</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    <Link href={`/warehouse/claims/${c.id}`} className="hover:text-indigo hover:underline">
                      {c.profiles?.full_name || c.profiles?.email || "—"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{c.claim_type.replace(/_/g, " ")}</td>
                  <td className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[c.status]}`}>
                    {c.status.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-muted">{c.deadline || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-muted">{c.refund_status.replace(/_/g, " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
