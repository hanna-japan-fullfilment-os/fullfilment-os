import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewCollectionForm } from "./NewCollectionForm";
import { listMyCreatorCollections } from "@/lib/services/collections";

export default async function CreatorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const collections = await listMyCreatorCollections(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="Creator"
        title="Your public collections"
        description="Followers who purchase through your collection earn you a commission — set by Hanna, credited automatically to your wallet."
      />

      <div className="mb-6">
        <NewCollectionForm />
      </div>

      {collections.length === 0 ? (
        <EmptyState title="No collections yet" body="Create one above." />
      ) : (
        <div className="space-y-2">
          {collections.map((c) => (
            <Link
              key={c.id}
              href={`/customer/creator/${c.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
            >
              <p className="text-sm text-ink">{c.title}</p>
              <p className="text-xs text-slate-muted">
                {c.is_published ? "Published" : "Draft"}
                {c.creator_commission_rate !== null && ` · ${(c.creator_commission_rate * 100).toFixed(1)}% commission`}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
