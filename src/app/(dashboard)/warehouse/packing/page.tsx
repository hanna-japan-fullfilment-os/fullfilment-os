import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getPackingQueue } from "./actions";

const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Waiting for packing",
  PACKING: "Being packed",
};

export default async function PackingQueuePage() {
  const jobs = await getPackingQueue();

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Packing"
        description="Consolidation jobs waiting to be boxed and weighed."
      />

      {jobs.length === 0 ? (
        <EmptyState
          title="Nothing waiting to be packed"
          body="Once a customer requests a consolidation, it'll show up here to box and weigh."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Packages</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="border-b border-sand-border last:border-0 hover:bg-paper">
                  <td className="px-0 py-0">
                    <Link href={`/warehouse/packing/${job.id}`} className="block px-4 py-3 text-ink">
                      {job.profiles?.full_name || "—"}
                      <div className="text-xs text-slate-muted">{job.profiles?.email}</div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {job.consolidation_job_packages.map((jp) => jp.packages.merchant).join(", ")}
                  </td>
                  <td className="px-4 py-3 text-slate-muted">
                    {new Date(job.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className={job.status === "PACKING" ? "text-vermilion" : "text-indigo"}>
                      {STATUS_LABEL[job.status] ?? job.status}
                    </span>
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
