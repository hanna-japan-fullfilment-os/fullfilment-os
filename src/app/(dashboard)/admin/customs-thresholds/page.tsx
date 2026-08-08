import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DeleteThresholdButton } from "./DeleteThresholdButton";
import type { CustomsFormThreshold } from "@/lib/types";

export default async function CustomsThresholdsPage() {
  const supabase = await createClient();

  const { data: thresholds } = await supabase
    .from("customs_form_thresholds")
    .select("*")
    .order("destination_country")
    .returns<CustomsFormThreshold[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Customs thresholds"
        description="The declared-value cutoff per destination above which a shipment needs CN23 instead of CN22."
      />

      <div className="mb-6">
        <Link
          href="/admin/customs-thresholds/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add threshold
        </Link>
      </div>

      {!thresholds || thresholds.length === 0 ? (
        <EmptyState title="No thresholds configured" body="Add at least a DEFAULT row as a fallback." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">CN23 threshold</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((t) => (
                <tr key={t.id} className="border-b border-sand-border last:border-0">
                  <td className="px-0 py-0">
                    <Link
                      href={`/admin/customs-thresholds/${t.id}`}
                      className="block px-4 py-3 text-ink hover:text-indigo"
                    >
                      {t.destination_country}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">¥{t.cn23_threshold_jpy.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <DeleteThresholdButton id={t.id} isDefault={t.destination_country === "DEFAULT"} />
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
