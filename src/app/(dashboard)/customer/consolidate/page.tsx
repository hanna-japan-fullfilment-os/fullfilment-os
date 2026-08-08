import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ConsolidationSelector } from "./ConsolidationSelector";
import { ConsolidationAdvisor } from "./ConsolidationAdvisor";
import { CancelJobButton } from "./CancelJobButton";
import type { ConsolidationJob, ConsolidationStatus, Package } from "@/lib/types";

interface JobWithPackages extends ConsolidationJob {
  consolidation_job_packages: { packages: Package }[];
}

const STATUS_LABEL: Record<ConsolidationStatus, string> = {
  REQUESTED: "Waiting for packing",
  PACKING: "Being packed",
  PACKED: "Packed — ready to ship",
  CANCELLED: "Cancelled",
};

export default async function ConsolidatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: stored }, { data: jobs }, { data: shipments }] = await Promise.all([
    supabase
      .from("packages")
      .select("*")
      .eq("customer_id", user!.id)
      .eq("status", "STORED")
      .order("created_at", { ascending: false })
      .returns<Package[]>(),
    supabase
      .from("consolidation_jobs")
      .select("*, consolidation_job_packages(packages(*))")
      .eq("customer_id", user!.id)
      .neq("status", "CANCELLED")
      .order("created_at", { ascending: false })
      .returns<JobWithPackages[]>(),
    supabase.from("shipments").select("id, consolidation_job_id").eq("customer_id", user!.id),
  ]);

  const shipmentByJobId = new Map((shipments ?? []).map((s) => [s.consolidation_job_id, s.id]));

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Consolidate packages"
        description="Combine packages in storage into a single outbound shipment."
      />

      <div className="mb-6">
        <ConsolidationAdvisor />
      </div>

      <section>
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Available to combine
        </h2>
        {!stored || stored.length === 0 ? (
          <EmptyState
            title="Nothing in storage yet"
            body="Once packages are logged in and marked as stored, they'll show up here to select for consolidation."
          />
        ) : stored.length === 1 ? (
          <EmptyState
            title="Only one package in storage"
            body="You need at least two stored packages to combine into a single shipment."
          />
        ) : (
          <ConsolidationSelector packages={stored} />
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Active requests
        </h2>
        {!jobs || jobs.length === 0 ? (
          <EmptyState
            title="No active consolidation requests"
            body="Once you combine packages, the job and its status will show up here until it's shipped."
          />
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const existingShipmentId = shipmentByJobId.get(job.id);
              return (
                <div key={job.id} className="rounded-lg border border-sand-border bg-white/60 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-medium text-ink">{STATUS_LABEL[job.status]}</p>
                      <p className="text-xs text-slate-muted">
                        Requested {new Date(job.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {job.status === "REQUESTED" && <CancelJobButton jobId={job.id} />}
                    {job.status === "PACKED" && !existingShipmentId && (
                      <Link
                        href={`/customer/checkout/${job.id}`}
                        className="rounded-md bg-indigo px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-indigo-deep"
                      >
                        Choose shipping
                      </Link>
                    )}
                    {existingShipmentId && (
                      <Link
                        href="/customer/shipments"
                        className="text-xs font-medium text-indigo hover:underline"
                      >
                        View shipment
                      </Link>
                    )}
                  </div>
                  <ul className="mt-3 space-y-1 text-sm text-slate-muted">
                    {job.consolidation_job_packages.map(({ packages: p }) => (
                      <li key={p.id}>
                        {p.merchant || "—"}
                        {p.weight_g && <span className="ml-2 text-xs">({(p.weight_g / 1000).toFixed(2)} kg)</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
