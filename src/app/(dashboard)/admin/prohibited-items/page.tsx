import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DeleteProhibitedItemButton } from "./DeleteProhibitedItemButton";
import type { ProhibitedItem } from "@/lib/types";

export default async function ProhibitedItemsPage() {
  const supabase = await createClient();

  const { data: items } = await supabase
    .from("prohibited_items")
    .select("*")
    .order("destination_country")
    .returns<ProhibitedItem[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Prohibited items"
        description="Human-maintained per-destination restrictions. Checked automatically when generating a customs declaration, and blocks label creation until resolved — this is a compliance list, not a data-quality one."
      />

      <div className="mb-6">
        <Link
          href="/admin/prohibited-items/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add rule
        </Link>
      </div>

      {!items || items.length === 0 ? (
        <EmptyState
          title="No rules configured"
          body="Nothing will be flagged as prohibited until rules are added here, per destination country."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">Pattern</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-sand-border last:border-0">
                  <td className="px-0 py-0">
                    <Link
                      href={`/admin/prohibited-items/${item.id}`}
                      className="block px-4 py-3 text-ink hover:text-indigo"
                    >
                      {item.destination_country}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-muted">
                    {item.item_pattern}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{item.reason}</td>
                  <td className="px-4 py-3 text-xs text-slate-muted">
                    {new Date(item.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <DeleteProhibitedItemButton id={item.id} />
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
