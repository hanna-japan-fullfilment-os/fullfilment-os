"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setHandlingInstructions } from "./handling-actions";
import type { PackageHandlingInstructions, PackagingPreference } from "@/lib/services/package-handling-instructions";

export function HandlingInstructionsForm({
  packageId,
  existing,
  serviceMemoryDefaults,
}: {
  packageId: string;
  existing: PackageHandlingInstructions | null;
  serviceMemoryDefaults?: { doNotOpen?: boolean | null; keepInvoicesAndDocumentation?: boolean | null };
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [holdForFutureShipment, setHoldForFutureShipment] = useState(existing?.hold_for_future_shipment ?? false);
  const [packagingPreference, setPackagingPreference] = useState<PackagingPreference | "">(
    existing?.packaging_preference ?? ""
  );
  const [addExtraProtection, setAddExtraProtection] = useState(existing?.add_extra_protection ?? false);
  const [photographBeforePacking, setPhotographBeforePacking] = useState(existing?.photograph_before_packing ?? false);
  const [doNotOpen, setDoNotOpen] = useState(existing?.do_not_open ?? serviceMemoryDefaults?.doNotOpen ?? false);
  const [separateFromOtherProducts, setSeparateFromOtherProducts] = useState(
    existing?.separate_from_other_products ?? false
  );
  const [wantsReturnToSeller, setWantsReturnToSeller] = useState(existing?.wants_return_to_seller ?? false);
  const [disposeUnwantedInserts, setDisposeUnwantedInserts] = useState(existing?.dispose_unwanted_inserts ?? false);
  const [removeInvoicesPromotionalMaterial, setRemoveInvoicesPromotionalMaterial] = useState(
    existing?.remove_invoices_promotional_material ??
      (serviceMemoryDefaults?.keepInvoicesAndDocumentation === null || serviceMemoryDefaults?.keepInvoicesAndDocumentation === undefined
        ? false
        : !serviceMemoryDefaults.keepInvoicesAndDocumentation)
  );
  const [requestsQuantitySplit, setRequestsQuantitySplit] = useState(existing?.requests_quantity_split ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    startTransition(async () => {
      const result = await setHandlingInstructions(packageId, {
        holdForFutureShipment,
        packagingPreference: packagingPreference || null,
        addExtraProtection,
        photographBeforePacking,
        doNotOpen,
        separateFromOtherProducts,
        wantsReturnToSeller,
        disposeUnwantedInserts,
        removeInvoicesPromotionalMaterial,
        requestsQuantitySplit,
        notes: notes || undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
        Handling instructions
      </h2>
      <p className="text-xs text-slate-muted">
        Tell us how you&apos;d like this specific item handled — different from your general packaging policy,
        this applies just to this package.
      </p>

      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {saved && !isPending && <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">Saved.</p>}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Shipment timing
        </label>
        <label className="mt-1 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={holdForFutureShipment} onChange={(e) => setHoldForFutureShipment(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Hold for a future shipment (don&apos;t include this yet)
        </label>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Retail packaging
        </label>
        <select
          value={packagingPreference}
          onChange={(e) => setPackagingPreference(e.target.value as PackagingPreference | "")}
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        >
          <option value="">No preference</option>
          <option value="REMOVE_RETAIL_PACKAGING">Remove retail packaging</option>
          <option value="PRESERVE_RETAIL_PACKAGING">Preserve retail packaging</option>
          <option value="ECO_FRIENDLY_PACKAGING">Use eco-friendly packaging when possible</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={addExtraProtection} onChange={(e) => setAddExtraProtection(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Add extra protection
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={photographBeforePacking} onChange={(e) => setPhotographBeforePacking(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Photograph before packing
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={doNotOpen} onChange={(e) => setDoNotOpen(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Do not open
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={separateFromOtherProducts} onChange={(e) => setSeparateFromOtherProducts(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Separate from other products
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={disposeUnwantedInserts} onChange={(e) => setDisposeUnwantedInserts(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Dispose of unwanted inserts
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={removeInvoicesPromotionalMaterial} onChange={(e) => setRemoveInvoicesPromotionalMaterial(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Remove invoices/promo material
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={requestsQuantitySplit} onChange={(e) => setRequestsQuantitySplit(e.target.checked)} className="h-4 w-4 accent-indigo" />
          Split quantities between shipments
        </label>
        <label className="flex items-center gap-2 text-sm text-vermilion">
          <input type="checkbox" checked={wantsReturnToSeller} onChange={(e) => setWantsReturnToSeller(e.target.checked)} className="h-4 w-4 accent-vermilion" />
          I want to return this to the seller
        </label>
      </div>

      {wantsReturnToSeller && (
        <p className="rounded-md bg-vermilion/10 px-3 py-2 text-xs text-vermilion">
          To actually start a return, please also{" "}
          <Link href="/customer/claims" className="underline">
            file a claim
          </Link>{" "}
          — this checkbox just flags your intent for our staff.
        </p>
      )}

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Notes <span className="normal-case text-slate-muted/70">(anything else we should know)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save instructions"}
      </button>
    </form>
  );
}
