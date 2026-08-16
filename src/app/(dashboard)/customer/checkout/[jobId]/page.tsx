import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { getCheckoutJob } from "../../shipping-actions";
import { CheckoutFlow } from "./CheckoutFlow";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = await params;
  const { job, options, billableWeightG, actualWeightG, boxCount, error } = await getCheckoutJob(jobId);

  if (!job) {
    notFound();
  }

  const dimensionalWeightGoverns =
    billableWeightG !== null && actualWeightG !== null && billableWeightG > actualWeightG;

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Choose shipping"
        description={
          actualWeightG === null
            ? undefined
            : dimensionalWeightGoverns
              ? `${boxCount} box${boxCount === 1 ? "" : "es"}, ${(actualWeightG / 1000).toFixed(2)} kg actual — but their size means carriers bill it as ${(billableWeightG! / 1000).toFixed(2)} kg (dimensional weight).`
              : `${boxCount} box${boxCount === 1 ? "" : "es"}, ${(actualWeightG / 1000).toFixed(2)} kg, confirmed at packing.`
        }
      />

      {error === "already-has-shipment" ? (
        <EmptyState
          title="This job already has a shipment"
          body="Check your Shipments page for its status."
        />
      ) : error ? (
        <EmptyState title="Can't check out yet" body={error} />
      ) : options.length === 0 ? (
        <EmptyState
          title="No shipping options available"
          body="There's no rate tier covering your destination and weight yet — contact support or check back once rates are added."
        />
      ) : (
        <CheckoutFlow jobId={jobId} options={options} />
      )}

      <p className="mt-4 text-xs">
        <Link href="/customer/consolidate" className="text-slate-muted hover:text-ink">
          ← Back to consolidation
        </Link>
      </p>
    </div>
  );
}
