import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { InspectionForm } from "./InspectionForm";
import { getInspectionContext } from "@/lib/services/inspection";
import type { Package } from "@/lib/types";

export default async function InspectPackagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: pkg } = await supabase.from("packages").select("*").eq("id", id).single<Package>();

  if (!pkg) {
    notFound();
  }

  const context = await getInspectionContext(supabase, id);

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse · Inspection"
        title={pkg.merchant || "Package"}
        description={pkg.description || "Record an inspection for this package."}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-lg border border-sand-border bg-white/60 p-4 text-xs sm:grid-cols-2">
        <div>
          <p className="font-medium uppercase tracking-wide text-slate-muted">Product category</p>
          <p className="text-ink">{context.productCategory ?? "Not matched to catalog"}</p>
        </div>
        <div>
          <p className="font-medium uppercase tracking-wide text-slate-muted">Protection plan</p>
          <p className="text-ink">{context.protectionTierName ?? "None selected"}</p>
          {context.protectionFeatures.length > 0 && (
            <p className="text-slate-muted">{context.protectionFeatures.join(", ")}</p>
          )}
        </div>
        {context.knownRisks.length > 0 && (
          <div>
            <p className="font-medium uppercase tracking-wide text-vermilion">Known product risks</p>
            <p className="text-ink">{context.knownRisks.join(", ")}</p>
          </div>
        )}
        {context.customerInstructions.length > 0 && (
          <div>
            <p className="font-medium uppercase tracking-wide text-slate-muted">Customer instructions</p>
            <p className="text-ink">{context.customerInstructions.join(", ")}</p>
            {context.customerNotes && <p className="mt-1 text-slate-muted">&ldquo;{context.customerNotes}&rdquo;</p>}
          </div>
        )}
      </div>

      <InspectionForm packageId={pkg.id} defaultTier={pkg.requested_inspection_tier ?? "FREE"} />
    </div>
  );
}
