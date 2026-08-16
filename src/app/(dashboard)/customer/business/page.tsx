import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { NewAccountForm } from "./NewAccountForm";
import { listMyBusinessAccounts } from "@/lib/services/b2b-accounts";

export default async function BusinessAccountsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const accounts = await listMyBusinessAccounts(supabase, user!.id);

  return (
    <div>
      <PageHeader
        eyebrow="B2B"
        title="Business accounts"
        description="Multiple team members with real approval limits — purchase orders auto-approve within a member's limit, or escalate to an owner or approver."
      />

      <div className="mb-6">
        <NewAccountForm />
      </div>

      {accounts.length === 0 ? (
        <EmptyState title="No business accounts yet" body="Create one above." />
      ) : (
        <div className="space-y-2">
          {accounts.map((a) => (
            <Link
              key={a.id}
              href={`/customer/business/${a.id}`}
              className="block rounded-md border border-sand-border bg-white/60 p-3 hover:border-indigo"
            >
              <p className="text-sm text-ink">{a.company_name}</p>
              <p className="text-xs text-slate-muted">{a.business_type.replace(/_/g, " ")}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
