import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import type { PersonalShoppingRequest, Quotation } from "@/lib/types";

interface RequestRow extends PersonalShoppingRequest {
  profiles: { full_name: string; email: string } | null;
  quotations: Quotation[];
}

const STATUS_COLORS: Record<PersonalShoppingRequest["status"], string> = {
  REQUESTED: "text-slate-muted",
  QUOTED: "text-indigo",
  APPROVED: "text-sage",
  REJECTED: "text-vermilion",
  EXPIRED: "text-vermilion",
  PURCHASING: "text-indigo",
  PURCHASED: "text-sage",
  CANCELLED: "text-slate-muted",
};

export default async function StaffShoppingRequestsPage() {
  const supabase = await createClient();

  const { data: requests } = await supabase
    .from("personal_shopping_requests")
    .select("*, profiles(full_name, email), quotations(*)")
    .order("created_at", { ascending: false })
    .returns<RequestRow[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Personal shopping requests"
        description="Requests waiting on a quote, approved purchases to execute, and everything in between."
      />

      {!requests || requests.length === 0 ? (
        <EmptyState title="No requests yet" body="Customer personal-shopping requests will appear here." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Requested</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">
                    <Link href={`/warehouse/shopping-requests/${r.id}`} className="hover:text-indigo hover:underline">
                      {r.profiles?.full_name || r.profiles?.email || "—"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{r.description}</td>
                  <td className="px-4 py-3 text-xs text-indigo">{r.purchase_mode.replace(/_/g, " ")}</td>
                  <td className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${STATUS_COLORS[r.status]}`}>
                    {r.status}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-muted">
                    {new Date(r.created_at).toLocaleDateString()}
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
