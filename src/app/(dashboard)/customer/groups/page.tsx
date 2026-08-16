import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewGroupForm } from "./NewGroupForm";
import { InviteResponseButtons } from "./InviteResponseButtons";

export default async function GroupsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: adminGroups }, { data: myMemberships }] = await Promise.all([
    supabase.from("consolidation_groups").select("*").eq("admin_customer_id", user!.id),
    supabase.from("consolidation_group_members").select("*, consolidation_groups(name)").eq("customer_id", user!.id),
  ]);

  const pendingInvites = (myMemberships ?? []).filter((m) => m.status === "INVITED");
  const acceptedMemberships = (myMemberships ?? []).filter((m) => m.status === "ACCEPTED");

  return (
    <div>
      <PageHeader
        eyebrow="Shared Consolidation"
        title="Group buys with friends and family"
        description="Combine orders and split shipping costs — by weight, volume, product value, or an equal share."
      />

      <div className="mb-6">
        <NewGroupForm />
      </div>

      {pendingInvites.length > 0 && (
        <div className="mb-6 space-y-2">
          <h2 className="text-sm font-semibold text-ink">Pending invites</h2>
          {pendingInvites.map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-md border border-indigo/30 bg-indigo/5 p-3">
              <p className="text-sm text-ink">
                {(m.consolidation_groups as unknown as { name: string } | null)?.name ?? "A group"}
              </p>
              <InviteResponseButtons memberRowId={m.id} />
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-3 text-sm font-semibold text-ink">Your groups</h2>
      {(!adminGroups || adminGroups.length === 0) && acceptedMemberships.length === 0 ? (
        <EmptyState title="No groups yet" body="Create one above, or wait for an invite." />
      ) : (
        <div className="space-y-2">
          {(adminGroups ?? []).map((g) => (
            <Link
              key={g.id}
              href={`/customer/groups/${g.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
            >
              <p className="text-sm text-ink">
                {g.name} <span className="text-xs text-indigo">(you&apos;re the admin)</span>
              </p>
            </Link>
          ))}
          {acceptedMemberships.map((m) => (
            <Link
              key={m.id}
              href={`/customer/groups/${m.group_id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
            >
              <p className="text-sm text-ink">
                {(m.consolidation_groups as unknown as { name: string } | null)?.name ?? "A group"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
