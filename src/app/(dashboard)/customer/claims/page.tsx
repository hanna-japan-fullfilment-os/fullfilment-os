import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import type { Claim } from "@/lib/services/claims";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "text-slate-muted",
  EVIDENCE_NEEDED: "text-vermilion",
  UNDER_REVIEW: "text-indigo",
  AWAITING_THIRD_PARTY: "text-indigo",
  RESOLVED: "text-sage",
  REJECTED: "text-vermilion",
  CLOSED: "text-slate-muted",
};

export default async function ClaimsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: claims } = await supabase
    .from("claims")
    .select("*")
    .eq("customer_id", user!.id)
    .order("created_at", { ascending: false })
    .returns<Claim[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Support"
        title="Returns & claims"
        description="A structured way to report a problem — evidence, deadlines, and refund status all in one place."
      />

      <div className="mb-6">
        <Link
          href="/customer/claims/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          + Report a problem
        </Link>
      </div>

      {!claims || claims.length === 0 ? (
        <EmptyState title="No claims" body="If something goes wrong with an order, report it here." />
      ) : (
        <div className="space-y-3">
          {claims.map((c) => (
            <Link
              key={c.id}
              href={`/customer/claims/${c.id}`}
              className="block rounded-lg border border-sand-border bg-white/60 p-4 hover:border-indigo"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink">{c.claim_type.replace(/_/g, " ")}</span>
                <span className={`text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[c.status]}`}>
                  {c.status.replace(/_/g, " ")}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-muted">{c.description}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
