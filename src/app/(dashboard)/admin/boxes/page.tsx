import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { BoxRowActions } from "./BoxRowActions";
import type { Box } from "@/lib/types";

export default async function AdminBoxesPage() {
  const supabase = await createClient();

  const { data: boxes } = await supabase
    .from("boxes")
    .select("*")
    .order("cost_jpy", { ascending: true })
    .returns<Box[]>();

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Box catalog"
        description="Standard box sizes, capacity, and cost — used by the packing algorithm to choose the smallest eligible box for a shipment."
      />

      <div className="mb-6">
        <Link
          href="/admin/boxes/new"
          className="inline-block rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep"
        >
          Add box
        </Link>
      </div>

      {!boxes || boxes.length === 0 ? (
        <EmptyState
          title="No box sizes yet"
          body="Add at least one box size before the packing algorithm (Module 9) has anything to choose from."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Dimensions (L×W×H)</th>
                <th className="px-4 py-3">Max weight</th>
                <th className="px-4 py-3">Cost</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {boxes.map((b) => (
                <tr key={b.id} className="border-b border-sand-border last:border-0">
                  <td className="px-0 py-0">
                    <Link href={`/admin/boxes/${b.id}`} className="block px-4 py-3 text-ink hover:text-indigo">
                      {b.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {b.length_cm}×{b.width_cm}×{b.height_cm} cm
                  </td>
                  <td className="px-4 py-3 text-slate-muted">{b.max_weight_kg} kg</td>
                  <td className="px-4 py-3 text-slate-muted">¥{b.cost_jpy.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium ${b.active ? "text-sage" : "text-slate-muted"}`}>
                      {b.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <BoxRowActions boxId={b.id} active={b.active} />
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
