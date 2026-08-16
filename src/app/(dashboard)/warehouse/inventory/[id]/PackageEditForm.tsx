"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PackagePhotoUpload } from "../../PackagePhotoUpload";
import { StatusSelect } from "../../StatusSelect";
import { updatePackageDetails } from "../../actions";
import type { Package, PackageStatus } from "@/lib/types";

export function PackageEditForm({ pkg }: { pkg: Package }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [merchant, setMerchant] = useState(pkg.merchant ?? "");
  const [description, setDescription] = useState(pkg.description ?? "");
  const [status, setStatus] = useState<PackageStatus>(pkg.status);
  const [weightG, setWeightG] = useState(pkg.weight_g?.toString() ?? "");
  const [lengthCm, setLengthCm] = useState(pkg.length_cm?.toString() ?? "");
  const [widthCm, setWidthCm] = useState(pkg.width_cm?.toString() ?? "");
  const [heightCm, setHeightCm] = useState(pkg.height_cm?.toString() ?? "");
  const [notes, setNotes] = useState(pkg.notes ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(pkg.photo_url ?? undefined);
  const [shelfLocation, setShelfLocation] = useState(pkg.shelf_location ?? "");
  const [inspectionResult, setInspectionResult] = useState(pkg.inspection_result ?? "");
  const [inspectionNotes, setInspectionNotes] = useState(pkg.inspection_notes ?? "");
  const [wasOpened, setWasOpened] = useState(pkg.was_opened);
  const [wasRepacked, setWasRepacked] = useState(pkg.was_repacked);
  const [retailBoxRemoved, setRetailBoxRemoved] = useState(pkg.retail_box_removed);
  const [bubbleWrapAdded, setBubbleWrapAdded] = useState(pkg.bubble_wrap_added);
  const [storageFeeJpy, setStorageFeeJpy] = useState(pkg.storage_fee_jpy.toString());

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    startTransition(async () => {
      const result = await updatePackageDetails({
        packageId: pkg.id,
        merchant,
        description: description || undefined,
        status,
        weightG: weightG ? Number(weightG) : undefined,
        lengthCm: lengthCm ? Number(lengthCm) : undefined,
        widthCm: widthCm ? Number(widthCm) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        notes: notes || undefined,
        photoUrl,
        shelfLocation: shelfLocation || undefined,
        inspectionResult: (inspectionResult || undefined) as "PENDING" | "PASSED" | "FAILED" | "NEEDS_REVIEW" | undefined,
        inspectionNotes: inspectionNotes || undefined,
        wasOpened,
        wasRepacked,
        retailBoxRemoved,
        bubbleWrapAdded,
        storageFeeJpy: storageFeeJpy ? Number(storageFeeJpy) : undefined,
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
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {saved && !error && (
        <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">Saved.</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Merchant
          </label>
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Tracking number
          </label>
          <input
            type="text"
            value={pkg.tracking_number ?? ""}
            disabled
            className="mt-1 w-full rounded-md border border-sand-border bg-paper px-3 py-2 text-sm text-slate-muted font-[family-name:var(--font-mono)]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Description
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Status
        </label>
        <StatusSelect value={status} onChange={setStatus} />
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Weight (g)
          </label>
          <input
            type="number"
            min="0"
            value={weightG}
            onChange={(e) => setWeightG(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            L (cm)
          </label>
          <input
            type="number"
            min="0"
            value={lengthCm}
            onChange={(e) => setLengthCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            W (cm)
          </label>
          <input
            type="number"
            min="0"
            value={widthCm}
            onChange={(e) => setWidthCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            H (cm)
          </label>
          <input
            type="number"
            min="0"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <PackagePhotoUpload initialUrl={pkg.photo_url} onUploaded={setPhotoUrl} />

      <div className="border-t border-sand-border pt-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-muted">Inspection</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Result
            </label>
            <select
              value={inspectionResult}
              onChange={(e) => setInspectionResult(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            >
              <option value="">Not inspected yet</option>
              <option value="PENDING">Pending</option>
              <option value="PASSED">Passed</option>
              <option value="FAILED">Issue found</option>
              <option value="NEEDS_REVIEW">Needs review</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Notes <span className="normal-case text-slate-muted/70">(visible to customer as a tooltip)</span>
            </label>
            <input
              type="text"
              value={inspectionNotes}
              onChange={(e) => setInspectionNotes(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-sand-border pt-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Warehouse operations
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Shelf location
            </label>
            <input
              type="text"
              value={shelfLocation}
              onChange={(e) => setShelfLocation(e.target.value)}
              placeholder="Rack A, Shelf 3, Bin 12"
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Storage fee (¥)
            </label>
            <input
              type="number"
              min="0"
              value={storageFeeJpy}
              onChange={(e) => setStorageFeeJpy(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={wasOpened}
              onChange={(e) => setWasOpened(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Opened for inspection
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={wasRepacked}
              onChange={(e) => setWasRepacked(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Repacked
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={retailBoxRemoved}
              onChange={(e) => setRetailBoxRemoved(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Retail box removed
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={bubbleWrapAdded}
              onChange={(e) => setBubbleWrapAdded(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Bubble wrap added
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Notes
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
        {isPending ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
