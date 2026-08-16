import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ReviewRow } from "./ReviewRow";

export default async function IdentificationReviewPage() {
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("image_identification_requests")
    .select("*, profiles(full_name, email)")
    .eq("needs_human_review", true)
    .eq("staff_reviewed", false)
    .order("created_at", { ascending: true });

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Identification review queue"
        description="Low or medium confidence identifications the AI flagged for a human to confirm before the customer relies on them."
      />

      {!requests || requests.length === 0 ? (
        <EmptyState title="Nothing to review" body="Low-confidence identifications will appear here." />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="rounded-lg border border-sand-border bg-white/60 p-4">
              <div className="flex items-start gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.image_url} alt="Uploaded" className="h-20 w-20 rounded-md border border-sand-border object-cover" />
                <div className="flex-1">
                  <p className="text-sm text-ink">
                    {r.identified_product_name || "Unidentified"} · <span className="text-xs text-vermilion">{r.confidence_level}</span>
                  </p>
                  <p className="text-xs text-slate-muted">
                    {(r.profiles as unknown as { full_name: string } | null)?.full_name} · {new Date(r.created_at).toLocaleString()}
                  </p>
                  <ReviewRow id={r.id} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
