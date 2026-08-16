import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { RequestActions } from "./RequestActions";
import { listMedia } from "@/lib/services/store-visit-concierge";
import type { StoreVisitRequest } from "@/lib/services/store-visit-concierge";

export default async function StoreVisitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase.from("store_visit_requests").select("*").eq("id", id).single<StoreVisitRequest>();
  if (!request) notFound();

  const media = await listMedia(supabase, id);

  return (
    <div>
      <PageHeader eyebrow="Store-in-Japan Concierge" title={request.product_or_store_description} />

      <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-sand-border bg-white/60 p-6 text-xs text-slate-muted sm:grid-cols-3">
        {request.service_fee_jpy !== null && <p>Service fee: ¥{request.service_fee_jpy.toLocaleString()}</p>}
        {request.spending_limit_jpy !== null && <p>Your authorized limit: ¥{request.spending_limit_jpy.toLocaleString()}</p>}
        {request.observed_price_jpy !== null && <p className="text-sage">Observed price: ¥{request.observed_price_jpy.toLocaleString()}</p>}
      </div>

      {media.length > 0 && (
        <div className="mb-6 space-y-2">
          <h2 className="text-sm font-semibold text-ink">From the shopper</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {media.map((m) => (
              <div key={m.id} className="rounded-md border border-sand-border p-2">
                {m.media_type === "PHOTO" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.media_url} alt="Store visit" className="w-full rounded-md object-cover" />
                ) : (
                  <a href={m.media_url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo hover:underline">
                    View video
                  </a>
                )}
                {m.notes && <p className="mt-1 text-xs text-slate-muted">{m.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <RequestActions request={request} />
    </div>
  );
}
