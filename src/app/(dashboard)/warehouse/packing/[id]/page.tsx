import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PackageStatusBadge } from "@/components/PackageStatusBadge";
import { selectBoxForJob } from "../actions";
import { PackingForm } from "./PackingForm";
import type { Box, ConsolidationJob, Package } from "@/lib/types";

interface JobWithDetails extends ConsolidationJob {
  profiles: { full_name: string; email: string } | null;
  consolidation_job_packages: { packages: Package }[];
}

export default async function PackingJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: job }, { data: boxes }, suggestion] = await Promise.all([
    supabase
      .from("consolidation_jobs")
      .select("*, profiles(full_name, email), consolidation_job_packages(packages(*))")
      .eq("id", id)
      .single<JobWithDetails>(),
    supabase.from("boxes").select("*").eq("active", true).order("cost_jpy").returns<Box[]>(),
    selectBoxForJob(id),
  ]);

  if (!job) {
    notFound();
  }

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Packing"
        title={job.profiles?.full_name || "Consolidation job"}
        description={job.profiles?.email}
      />

      {job.consolidation_job_packages.some(({ packages: p }) => !p.product_id) && (
        <p className="mb-4 rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
          One or more packages below aren&apos;t matched to a product yet — that means the customs declaration
          generated later will need manual review. Match them from each package&apos;s Inventory page before
          shipping if possible.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Packages in this job
          </h2>
          <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
                <tr>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Weight</th>
                  <th className="px-4 py-3">Dimensions</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {job.consolidation_job_packages.map(({ packages: p }) => (
                  <tr key={p.id} className="border-b border-sand-border last:border-0">
                    <td className="px-4 py-3 text-ink">
                      {p.merchant || "—"}
                      {!p.product_id && (
                        <Link
                          href={`/warehouse/inventory/${p.id}`}
                          className="ml-2 text-xs font-medium text-vermilion hover:underline"
                        >
                          no product matched
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-muted">
                      {p.weight_g ? `${(p.weight_g / 1000).toFixed(2)} kg` : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-muted">
                      {p.length_cm && p.width_cm && p.height_cm
                        ? `${p.length_cm}×${p.width_cm}×${p.height_cm} cm`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <PackageStatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            <PackingForm
              jobId={job.id}
              status={job.status}
              boxes={boxes ?? []}
              suggestedBoxId={suggestion.box?.id ?? null}
              suggestedWeightG={suggestion.totalWeightG}
              needsManualReview={suggestion.needsManualReview}
            />
          </div>
        </div>

        <div className="rounded-lg border border-sand-border bg-white/60 p-5">
          <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Suggested box
          </h3>
          {suggestion.box ? (
            <div className="mt-3">
              <p className="stamp inline-block text-indigo">{suggestion.box.name}</p>
              <p className="mt-2 text-xs text-slate-muted">
                {suggestion.box.length_cm}×{suggestion.box.width_cm}×{suggestion.box.height_cm} cm · max{" "}
                {suggestion.box.max_weight_kg} kg
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-vermilion">No box fits — needs manual review.</p>
          )}
          <div className="mt-4 border-t border-sand-border pt-4 text-xs text-slate-muted">
            <p>Estimated weight: {(suggestion.totalWeightG / 1000).toFixed(2)} kg</p>
            <p>Estimated volume: {(suggestion.totalVolumeCm3 / 1000).toFixed(1)} L</p>
            <p className="mt-2">
              Estimates use each package&apos;s recorded weight/dimensions, falling back to its matched
              product&apos;s defaults where a package wasn&apos;t individually measured.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
