import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { GiftSuggestionsPanel } from "./GiftSuggestionsPanel";

export default async function GiftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: gift } = await supabase.from("gift_requests").select("*").eq("id", id).single();
  if (!gift) notFound();

  const { data: linkedRequests } = await supabase
    .from("personal_shopping_requests")
    .select("id, description, status")
    .eq("gift_request_id", id);

  return (
    <div>
      <PageHeader eyebrow="Gift Concierge" title={`For ${gift.recipient_name}`} description={gift.occasion ?? undefined} />

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-sand-border bg-white/60 p-6 text-xs text-slate-muted sm:grid-cols-4">
        {gift.budget_brl && <p>Budget: R${gift.budget_brl.toFixed(2)}</p>}
        {gift.interests && <p>Interests: {gift.interests}</p>}
        {gift.gift_wrapping && <p className="text-sage">Gift wrapping</p>}
        {gift.story_card_requested && <p className="text-sage">Story card</p>}
        {gift.gift_receipt && <p className="text-sage">Gift receipt</p>}
      </div>

      {linkedRequests && linkedRequests.length > 0 && (
        <div className="mb-6 space-y-2">
          <h2 className="text-sm font-semibold text-ink">Chosen item</h2>
          {linkedRequests.map((r) => (
            <div key={r.id} className="rounded-md border border-sand-border bg-white/60 p-3">
              <p className="text-sm text-ink">{r.description}</p>
              <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{r.status}</span>
            </div>
          ))}
        </div>
      )}

      <GiftSuggestionsPanel giftId={gift.id} />
    </div>
  );
}
