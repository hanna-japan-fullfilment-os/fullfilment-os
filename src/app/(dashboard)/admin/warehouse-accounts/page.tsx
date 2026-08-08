import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { AccountRowActions } from "./AccountRowActions";
import type { WarehouseAccountStatus } from "@/lib/types";

interface AccountRow {
  user_id: string;
  warehouse_code: string;
  status: WarehouseAccountStatus;
  created_at: string;
  profiles: {
    full_name: string;
    email: string;
    country: string | null;
  } | null;
}

export default async function AdminWarehouseAccountsPage() {
  const supabase = await createClient();

  const { data: accounts } = await supabase
    .from("warehouse_accounts")
    .select("user_id, warehouse_code, status, created_at, profiles(full_name, email, country)")
    .order("created_at", { ascending: false })
    .returns<AccountRow[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Warehouse Accounts"
        description="Every customer's permanent warehouse code and its status."
      />

      {!accounts || accounts.length === 0 ? (
        <EmptyState
          title="No warehouse accounts yet"
          body="Every new customer gets one automatically on sign-up. They'll appear here as people register."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.user_id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3">
                    <div className="text-ink">{a.profiles?.full_name || "—"}</div>
                    <div className="text-xs text-slate-muted">{a.profiles?.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="stamp text-xs text-indigo">{a.warehouse_code}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{a.profiles?.country || "—"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-medium ${
                        a.status === "ACTIVE" ? "text-sage" : "text-vermilion"
                      }`}
                    >
                      {a.status === "ACTIVE" ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <AccountRowActions userId={a.user_id} status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
