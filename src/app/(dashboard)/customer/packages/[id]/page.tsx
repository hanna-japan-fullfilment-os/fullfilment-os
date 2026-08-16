import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { getPackageDigitalTwin } from "@/lib/services/package-digital-twin";
import { getPackageHandlingInstructions } from "@/lib/services/package-handling-instructions";
import { getMemory } from "@/lib/services/customer-service-memory";
import { getBeautyIntelligence } from "@/lib/services/beauty-intelligence";
import { getCardsForProduct } from "@/lib/services/cultural-cards";
import { listProtectionTiers, getSelectionForPackage } from "@/lib/services/protection-tiers";
import { getRecordForPackage, getRecordWithItems } from "@/lib/services/unboxing-evidence";
import { getInspectionSla } from "@/lib/services/service-level-commitments";
import { getReturnRequestForPackage, getOriginalPaymentContext } from "@/lib/services/returns-inside-japan";
import { getDispositionRequestForPackage } from "@/lib/services/disposition-requests";
import { HandlingInstructionsForm } from "./HandlingInstructionsForm";
import { ReturnFlowPanel } from "./ReturnFlowPanel";
import { DispositionPanel } from "./DispositionPanel";
import { ProtectionTierSelector } from "./ProtectionTierSelector";

const RESULT_COLORS: Record<string, string> = {
  PASSED: "text-sage",
  FAILED: "text-vermilion",
  NEEDS_REVIEW: "text-indigo",
};

export default async function PackageDigitalTwinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [twin, existingInstructions, serviceMemory] = await Promise.all([
    getPackageDigitalTwin(supabase, id),
    getPackageHandlingInstructions(supabase, id),
    getMemory(supabase, user!.id),
  ]);

  if (!twin) {
    notFound();
  }

  const inspectionSla = await getInspectionSla(supabase, id);

  const { package: pkg, product, volumetricWeightG, billableWeightG, hazardFlags, customsDescriptionDraft, inspections, chainOfCustody } = twin;

  const beautyIntelligence =
    product?.is_cosmetic && product.id ? await getBeautyIntelligence(supabase, user!.id, product.id) : null;

  const culturalCards = product?.id ? await getCardsForProduct(supabase, product.id) : [];

  const [protectionTiers, currentSelection] = await Promise.all([
    listProtectionTiers(supabase),
    getSelectionForPackage(supabase, id),
  ]);

  const unboxingRecord = await getRecordForPackage(supabase, id);
  const unboxingItems = unboxingRecord ? (await getRecordWithItems(supabase, unboxingRecord.id)).items : [];

  const [returnRequest, { originalPaidBrl }] = await Promise.all([
    getReturnRequestForPackage(supabase, id),
    getOriginalPaymentContext(supabase, id),
  ]);

  const dispositionRequest = await getDispositionRequestForPackage(supabase, id);

  const { data: activeListing } = await supabase
    .from("marketplace_listings")
    .select("id")
    .eq("package_id", id)
    .eq("status", "ACTIVE")
    .maybeSingle();

  return (
    <div>
      <PageHeader
        eyebrow="Package"
        title={pkg.merchant || product?.name || "Package"}
        description={pkg.description || undefined}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {pkg.photo_url && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-muted">Exterior</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pkg.photo_url} alt="Package exterior" className="w-full rounded-md border border-sand-border object-cover" />
          </div>
        )}
        {pkg.inspection_photo_url && (
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-muted">Interior / inspection</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pkg.inspection_photo_url} alt="Package interior" className="w-full rounded-md border border-sand-border object-cover" />
          </div>
        )}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 rounded-lg border border-sand-border bg-white/60 p-6 sm:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Weight</p>
          <p className="text-sm text-ink">{pkg.weight_g ? `${pkg.weight_g}g` : "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Dimensions</p>
          <p className="text-sm text-ink">
            {pkg.length_cm && pkg.width_cm && pkg.height_cm
              ? `${pkg.length_cm}×${pkg.width_cm}×${pkg.height_cm} cm`
              : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Volumetric weight</p>
          <p className="text-sm text-ink">{volumetricWeightG ? `${volumetricWeightG}g` : "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Billable weight</p>
          <p className="text-sm font-semibold text-ink">{billableWeightG ? `${billableWeightG}g` : "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Declared value</p>
          <p className="text-sm text-ink">{pkg.declared_value_jpy ? `¥${pkg.declared_value_jpy.toLocaleString()}` : "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Warehouse location</p>
          <p className="text-sm text-ink">{pkg.shelf_location || "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-muted">Packaging</p>
          <p className="text-sm text-ink">
            {[pkg.was_opened && "Opened", pkg.was_repacked && "Repacked", pkg.retail_box_removed && "Retail box removed", pkg.bubble_wrap_added && "Bubble wrap added"]
              .filter(Boolean)
              .join(", ") || "Unopened, original packaging"}
          </p>
        </div>
      </div>

      {hazardFlags.length > 0 && (
        <div className="mb-6 rounded-md bg-indigo/5 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo">Classifications</p>
          <p className="mt-1 text-sm text-ink">{hazardFlags.join(", ")}</p>
        </div>
      )}

      {beautyIntelligence && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Beauty intelligence
          </h2>
          <p className="text-sm text-ink">{beautyIntelligence.summary}</p>
          {beautyIntelligence.ingredients.length > 0 && (
            <p className="mt-2 text-xs text-slate-muted">
              <span className="font-medium">Ingredients:</span> {beautyIntelligence.ingredients.join(", ")}
            </p>
          )}
          {beautyIntelligence.expirationInfo && (
            <p className="mt-1 text-xs text-slate-muted">
              <span className="font-medium">Expiration:</span> {beautyIntelligence.expirationInfo}
            </p>
          )}
          {beautyIntelligence.isRefillable && <p className="mt-1 text-xs text-sage">Refillable</p>}
          {beautyIntelligence.similarOwnedProducts.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-medium text-slate-muted">You already have:</p>
              {beautyIntelligence.similarOwnedProducts.map((p) => (
                <p key={p.packageId} className="text-xs text-ink">
                  {p.productName}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {culturalCards.length > 0 && (
        <div className="mb-6 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Worth knowing about this product
          </h2>
          {culturalCards.map((card) => (
            <div key={card.id} className="rounded-md border border-sand-border bg-white/60 p-4">
              <p className="text-sm font-medium text-ink">{card.title}</p>
              <p className="mt-1 text-sm text-slate-muted">{card.explanation_pt}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mb-6">
        <ProtectionTierSelector packageId={pkg.id} tiers={protectionTiers} currentSelection={currentSelection} />
      </div>

      {unboxingItems.filter((i) => i.media_url).length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <h2 className="mb-2 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
            Unboxing evidence
          </h2>
          <p className="mb-3 text-xs text-slate-muted">
            Recorded when your package was opened — protects both you and Hanna if there&apos;s ever a dispute.
          </p>
          <div className="space-y-2">
            {unboxingItems
              .filter((i) => i.media_url)
              .map((item) => (
                <div key={item.id} className="text-sm">
                  <span className="font-medium text-ink">{item.evidence_type.replace(/_/g, " ")}</span>
                  {item.notes && <span className="text-slate-muted"> — {item.notes}</span>}
                  {item.media_url && (
                    <a href={item.media_url} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-indigo hover:underline">
                      View
                    </a>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="mb-6">
        <ReturnFlowPanel packageId={pkg.id} returnRequest={returnRequest} originalPaidBrl={originalPaidBrl} />
      </div>

      <div className="mb-6">
        <DispositionPanel packageId={pkg.id} dispositionRequest={dispositionRequest} hasActiveListing={Boolean(activeListing)} />
      </div>

      {customsDescriptionDraft && (
        <div className="mb-6 rounded-md border border-sand-border bg-paper px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-muted">Customs description draft</p>
          <p className="mt-1 text-sm text-ink">{customsDescriptionDraft}</p>
        </div>
      )}

      <div className="mb-6">
        <HandlingInstructionsForm
          packageId={pkg.id}
          existing={existingInstructions}
          serviceMemoryDefaults={{
            doNotOpen: serviceMemory?.collects_sealed_items,
            keepInvoicesAndDocumentation: serviceMemory?.keep_invoices_and_documentation,
          }}
        />
      </div>

      {inspections.length > 0 && (
        <div className="mb-6 rounded-lg border border-sand-border bg-white/60 p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
              Inspection history
            </h2>
            {inspectionSla && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  inspectionSla.status === "COMPLETED_ON_TIME" || inspectionSla.status === "ON_TRACK"
                    ? "bg-sage/10 text-sage"
                    : inspectionSla.status === "AT_RISK"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-vermilion/10 text-vermilion"
                }`}
              >
                {inspectionSla.status === "COMPLETED_ON_TIME" && "Completed within commitment"}
                {inspectionSla.status === "COMPLETED_LATE" && "Completed outside commitment"}
                {inspectionSla.status === "ON_TRACK" && "On track"}
                {inspectionSla.status === "AT_RISK" && "Approaching commitment"}
                {inspectionSla.status === "MISSED" && "Outside expected time"}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {inspections.map((insp) => (
              <div key={insp.id} className="text-sm">
                <span className={`font-semibold ${RESULT_COLORS[insp.overall_result]}`}>{insp.overall_result}</span>
                <span className="text-slate-muted"> — {insp.tier.replace("_", " ")} · {new Date(insp.performed_at).toLocaleDateString()}</span>
                {insp.notes && <p className="text-xs text-slate-muted">{insp.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-sand-border bg-white/60 p-6">
        <h2 className="mb-3 font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          Chain of custody
        </h2>
        {chainOfCustody.length === 0 ? (
          <p className="text-sm text-slate-muted">No events logged yet.</p>
        ) : (
          <div className="space-y-2">
            {chainOfCustody.map((e) => (
              <div key={e.id} className="text-xs text-slate-muted">
                <span className="font-medium text-ink">{e.action.replace(/_/g, " ")}</span>
                {e.notes && ` — ${e.notes}`}
                <span className="text-slate-muted/70"> · {new Date(e.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
