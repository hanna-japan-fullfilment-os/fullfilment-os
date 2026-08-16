import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { RoleSelect } from "./RoleSelect";
import { TierSelect } from "./TierSelect";
import type { Profile } from "@/lib/types";

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<Profile[]>();

  return (
    <div>
      <PageHeader eyebrow="Admin" title="Users" description="Everyone with an account on the platform." />

      {!profiles || profiles.length === 0 ? (
        <EmptyState title="No users yet" body="Registered customers and staff accounts will be listed here." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Membership</th>
                <th className="px-4 py-3">Country</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={p.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">{p.full_name || "—"}</td>
                  <td className="px-4 py-3 text-slate-muted">{p.email}</td>
                  <td className="px-4 py-3">
                    <RoleSelect userId={p.id} currentRole={p.role} />
                  </td>
                  <td className="px-4 py-3">
                    <TierSelect userId={p.id} currentTier={p.membership_tier} />
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{p.country || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
