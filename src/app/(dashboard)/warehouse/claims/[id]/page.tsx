import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { ClaimActions } from "./ClaimActions";
import { CommunicationForm } from "./CommunicationForm";
import { getClaimDetail, getEvidenceRequirements, listCommunications } from "@/lib/services/claims";

export default async function StaffClaimDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { claim, evidence, events } = await getClaimDetail(supabase, id);

  if (!claim) {
    notFound();
  }

  const [evidenceRequirements, communications] = await Promise.all([
    getEvidenceRequirements(supabase, claim.claim_type),
    listCommunications(supabase, claim.id),
  ]);

  const { data: customerProfile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", claim.customer_id)
    .single();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Claims"
        title={claim.claim_type.replace(/_/g, " ")}
        description={`${customerProfile?.full_name ?? customerProfile?.email ?? "Customer"} · ${claim.description}`}
      />

      {claim.requested_resolution && (
        <p className="mb-6 rounded-md bg-indigo/5 px-3 py-2 text-sm text-indigo">
          Customer requested: {claim.requested_resolution}
        </p>
      )}

      {(claim.responsible_party || claim.expected_response_date) && (
        <div className="mb-6 flex gap-4 rounded-md bg-paper px-3 py-2 text-xs text-slate-muted">
          {claim.responsible_party && <span>Responsible: <span className="font-medium text-ink">{claim.responsible_party}</span></span>}
          {claim.expected_response_date && <span>Expected response: <span className="font-medium text-ink">{claim.expected_response_date}</span></span>}
        </div>
      )}

      {evidenceRequirements.length > 0 && (
        <div className="mb-6 rounded-md bg-indigo/5 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo">Evidence checklist for this claim type</p>
          <ul className="mt-1 space-y-0.5">
            {evidenceRequirements.map((r) => (
              <li key={r.id} className="text-sm text-ink">
                • {r.evidence_description}
              </li>
            ))}
          </ul>
        </div>
      )}

      {evidence.length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Evidence ({evidence.length})
          </h2>
          <div className="grid grid-cols-4 gap-3">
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

      <div className="mb-6">
        <ClaimActions claim={claim} />
      </div>

      <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Seller / carrier communication
        </h2>
        {communications.length > 0 && (
          <div className="mb-3 space-y-2">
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
        )}
        <CommunicationForm claimId={claim.id} />
      </div>

      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Timeline
        </h2>
        <div className="space-y-2">
          {events.map((e) => (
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
