import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getOrderTimeline } from "@/lib/services/order-timeline";

export default async function OrderTimelinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: request } = await supabase.from("personal_shopping_requests").select("description").eq("id", id).maybeSingle();
  if (!request) notFound();

  const timeline = await getOrderTimeline(supabase, id);

  return (
    <div>
      <PageHeader eyebrow="Order Timeline" title={request.description ?? "Your request"} description="Every real step, in order — from request to delivery." />

      <div className="space-y-4">
        {timeline.map((event, i) => (
          <div key={i} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className="h-2.5 w-2.5 rounded-full bg-indigo" />
              {i < timeline.length - 1 && <div className="w-px flex-1 bg-sand-border" />}
            </div>
            <div className="pb-4">
              <p className="text-sm font-medium text-ink">{event.label}</p>
              <p className="text-xs text-slate-muted">{new Date(event.timestamp).toLocaleString()}</p>
              {event.detail && <p className="text-xs text-slate-muted">{event.detail}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
