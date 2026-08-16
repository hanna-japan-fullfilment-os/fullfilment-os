import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EvidenceUpload } from "../EvidenceUpload";
import { getEvidenceRequirements, listCommunications } from "@/lib/services/claims";
import { getClaimResponseSla } from "@/lib/services/service-level-commitments";
import type { Claim, ClaimEvidence, ClaimEvent } from "@/lib/services/claims";

const STATUS_COLORS: Record<string, string> = {
  OPEN: "text-slate-muted",
  EVIDENCE_NEEDED: "text-vermilion",
  UNDER_REVIEW: "text-indigo",
  AWAITING_THIRD_PARTY: "text-indigo",
  RESOLVED: "text-sage",
  REJECTED: "text-vermilion",
  CLOSED: "text-slate-muted",
};

export default async function ClaimDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: claim }, { data: evidence }, { data: events }] = await Promise.all([
    supabase.from("claims").select("*").eq("id", id).single<Claim>(),
    supabase
      .from("claim_evidence")
      .select("*")
      .eq("claim_id", id)
      .order("created_at", { ascending: false })
      .returns<ClaimEvidence[]>(),
    supabase
      .from("claim_events")
      .select("*")
      .eq("claim_id", id)
      .order("created_at", { ascending: true })
      .returns<ClaimEvent[]>(),
  ]);

  if (!claim) {
    notFound();
  }

  const [evidenceRequirements, communications, responseSla] = await Promise.all([
    getEvidenceRequirements(supabase, claim.claim_type),
    listCommunications(supabase, claim.id),
    getClaimResponseSla(supabase, claim.id),
  ]);

  const canAddEvidence = !["RESOLVED", "REJECTED", "CLOSED"].includes(claim.status);

  return (
    <div>
      <PageHeader
        eyebrow="Support"
        title={claim.claim_type.replace(/_/g, " ")}
        description={claim.description}
      />

      {responseSla && (
        <p className="mb-4 text-xs">
          <span
            className={`rounded-full px-2 py-0.5 font-medium ${
              responseSla.status === "COMPLETED_ON_TIME" || responseSla.status === "ON_TRACK"
                ? "bg-sage/10 text-sage"
                : responseSla.status === "AT_RISK"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-vermilion/10 text-vermilion"
            }`}
          >
            {responseSla.status === "COMPLETED_ON_TIME" && "Responded within commitment"}
            {responseSla.status === "COMPLETED_LATE" && "Response took longer than our commitment"}
            {responseSla.status === "ON_TRACK" && "Response on track"}
            {responseSla.status === "AT_RISK" && "Response approaching our commitment"}
            {responseSla.status === "MISSED" && "Response outside our expected time"}
          </span>
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 rounded-lg border border-sand-border bg-white/60 p-6 sm:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Status</p>
          <p className={`text-sm font-semibold ${STATUS_COLORS[claim.status]}`}>
            {claim.status.replace(/_/g, " ")}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Deadline</p>
          <p className="text-sm text-ink">{claim.deadline || "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Refund status</p>
          <p className="text-sm text-ink">{claim.refund_status.replace(/_/g, " ")}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Refund amount</p>
          <p className="text-sm text-ink">
            {claim.refund_amount_jpy ? `¥${claim.refund_amount_jpy.toLocaleString()}` : "—"}
          </p>
        </div>
      </div>

      {(claim.responsible_party || claim.expected_response_date) && (
        <div className="mb-6 flex gap-4 rounded-md bg-paper px-3 py-2 text-xs text-slate-muted">
          {claim.responsible_party && <span>Currently with: <span className="font-medium text-ink">{claim.responsible_party}</span></span>}
          {claim.expected_response_date && <span>Expected response: <span className="font-medium text-ink">{claim.expected_response_date}</span></span>}
        </div>
      )}

      {evidenceRequirements.length > 0 && canAddEvidence && (
        <div className="mb-6 rounded-md bg-indigo/5 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo">What would help your claim</p>
          <ul className="mt-1 space-y-0.5">
            {evidenceRequirements.map((r) => (
              <li key={r.id} className="text-sm text-ink">
                • {r.evidence_description}
              </li>
            ))}
          </ul>
        </div>
      )}

      {claim.resolution_notes && (
        <div className="mb-6 rounded-md border border-sage/40 bg-sage/5 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Resolution</p>
          <p className="mt-1 text-sm text-ink">{claim.resolution_notes}</p>
        </div>
      )}

      {canAddEvidence && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <EvidenceUpload claimId={claim.id} />
        </div>
      )}

      {evidence && evidence.length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Evidence
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {evidence.map((e) => (
              <a
                key={e.id}
                href={e.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-md border border-sand-border p-2 text-center text-xs text-indigo hover:border-indigo"
              >
                {e.file_type === "video" ? "🎥" : "📷"} View
              </a>
            ))}
          </div>
        </div>
      )}

      {communications.length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Seller / carrier communication
          </h2>
          <div className="space-y-2">
            {communications.map((c) => (
              <div key={c.id} className="text-xs text-slate-muted">
                <span className="font-medium text-ink">
                  {c.direction === "SENT" ? "→" : "←"} {c.party}
                </span>
                {" — "}
                {c.content}
                <span className="text-slate-muted/70"> · {new Date(c.communicated_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Timeline
        </h2>
        <div className="space-y-2">
          {(events ?? []).map((e) => (
            <div key={e.id} className="text-xs text-slate-muted">
              <span className="font-medium text-ink">{e.action.replace(/_/g, " ")}</span>
              {e.notes && ` — ${e.notes}`}
              <span className="text-slate-muted/70"> · {new Date(e.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
