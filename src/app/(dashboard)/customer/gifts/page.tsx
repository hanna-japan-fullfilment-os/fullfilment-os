import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewGiftForm } from "./NewGiftForm";
import { listMyGiftRequests } from "@/lib/services/gift-concierge";

export default async function GiftsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const gifts = await listMyGiftRequests(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Gift Concierge"
        title="Gifts from Japan"
        description="Tell Hanna who it's for — wrapping, a Portuguese story card, and a gift receipt are all handled for you."
      />

      <div className="mb-6">
        <NewGiftForm />
      </div>

      {gifts.length === 0 ? (
        <EmptyState title="No gifts planned yet" body="Start one above." />
      ) : (
        <div className="space-y-2">
          {gifts.map((g) => (
            <Link
              key={g.id}
              href={`/customer/gifts/${g.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink">
                  For {g.recipient_name}
                  {g.occasion && ` — ${g.occasion}`}
                </p>
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo">{g.status}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
