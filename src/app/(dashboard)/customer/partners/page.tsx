import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getMyPartners } from "@/lib/services/white-label-partners";

export default async function MyPartnersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const partners = await getMyPartners(supabase, user!.id);

  return (
    <div>
      <PageHeader eyebrow="Partner" title="Your partner accounts" />

      {partners.length === 0 ? (
        <EmptyState title="You're not a member of any partner account" body="Ask Hanna to add you if you represent a partner." />
      ) : (
        <div className="space-y-2">
          {partners.map((p) => (
            <Link key={p.id} href={`/customer/partners/${p.id}`} className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo">
              <p className="text-sm text-ink">{p.partner_name}</p>
              <p className="text-xs text-slate-muted">{p.partner_type.replace(/_/g, " ")}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
